"""Verify the served static site using only the standard library."""
import argparse
import gzip
from http.client import HTTPConnection, HTTPSConnection
import re
from urllib.parse import urlsplit

from release import HERE, check, read_tree, verify


def test(base, version=None, context=None):
    uri = urlsplit(base)
    local = uri.scheme in ('http', 'https') and uri.hostname == '127.0.0.1' and uri.port and not (
        uri.username or uri.password or uri.path or uri.query or uri.fragment)
    check(local or base == 'https://capyflow.cn', '仅检查本机或正式站点')
    track = 'preview' if uri.hostname == '127.0.0.1' else 'live'
    if version is None:
        active = HERE / 'runtime' / track / 'active.conf'
        check(active.is_file(), '请先运行 release.py 选择版本')
        match = re.match(r'root /srv/versions/([a-f0-9]{20});\n', active.read_text('ascii'))
        check(match, '请检查 active.conf 中的当前版本')
        version = match[1]
    check(re.fullmatch(r'[a-f0-9]{20}', version), '版本标识错误')
    folder = HERE/'runtime'/track/version
    check(verify(read_tree(folder), track) == version, '待核对的版本内容不匹配')
    calls = 0

    def request(path, encoding='identity'):
        nonlocal calls
        calls += 1
        if uri.scheme == 'https':
            client = HTTPSConnection(uri.hostname, uri.port, timeout=10, context=context)
        else:
            client = HTTPConnection(uri.hostname, uri.port, timeout=10)
        try:
            client.request('GET', path, headers={'Accept-Encoding': encoding})
            response = client.getresponse()
            return response.status, response.headers, response.read()
        finally:
            client.close()

    routes = {'/': 'index.html', '/me/': 'me/index.html', '/?theme=night': 'index.html'}
    for path in sorted(folder.rglob('*')):
        if path.is_file() and path.suffix != '.html':
            name = path.relative_to(folder).as_posix()
            routes['/'+name] = name
    for route, name in routes.items():
        status, headers, data = request(route)
        check(status == 200 and data == (folder/name).read_bytes(), '响应内容不一致 '+route)
        if route.startswith('/_next/'):
            check('immutable' in headers.get('Cache-Control', ''), '缓存设置错误 '+route)
        else:
            check(headers.get('Cache-Control') == 'no-cache', '页面缓存错误 '+route)
        check(headers.get('X-Content-Type-Options') == 'nosniff'
              and headers.get('X-Frame-Options') == 'SAMEORIGIN'
              and headers.get('Referrer-Policy') == 'strict-origin-when-cross-origin', '响应头缺失')
        mime = {'html': 'text/html', 'css': 'text/css', 'webp': 'image/webp', 'svg': 'image/svg+xml',
                'png': 'image/png', 'jpg': 'image/jpeg', 'js': 'application/javascript',
                'xml': 'text/xml', 'txt': 'text/plain'}[name.rsplit('.', 1)[-1]]
        check(headers.get_content_type() == mime, '媒体类型错误 '+route)
        if track == 'preview':
            check('noindex' in headers.get('X-Robots-Tag',''), '演练站禁止收录')
        else:
            check('noindex' not in headers.get('X-Robots-Tag', ''), '正式页面不应禁止收录')
    status, headers, data = request('/', 'gzip')
    check(headers.get('Content-Encoding') == 'gzip' and gzip.decompress(data) == (folder/'index.html').read_bytes(), 'gzip 验证失败')
    status, headers, _ = request('/me')
    check(status in (301,308) and headers.get('Location') == '/me/', '个人页目录跳转异常')
    status, headers, _ = request('/me?theme=night')
    check(status in (301,308) and headers.get('Location') == '/me/?theme=night', '跳转丢失主题参数')
    missing_pages = ['/unknown/', '/404.html', '/404/', '/404/index.html', '/_preview/phone/',
                     '/_next/static/not-found.js', '/writing/']
    if track == 'preview':
        missing_pages.extend(['/nginx.conf', '/active.conf', '/issuer.conf', '/.env', '/package.json',
                              '/deploy/compose.yaml', '/nginx/site.conf'])
    for missing in missing_pages:
        status, headers, data = request(missing)
        check(status == 404 and data == (folder/'404.html').read_bytes(), '自定义 404 异常 '+missing)
        check('no-store' in headers.get('Cache-Control',''), '错误页面缓存异常')
        check('noindex' in headers.get('X-Robots-Tag', ''), '错误页面禁止收录')
    print('PASS', uri.scheme, version, calls, 'responses, exact bytes, redirect, cache, gzip and 404')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('url', nargs='?', default='http://127.0.0.1:8180')
    p.add_argument('version', nargs='?', help='默认读取当前选中的版本')
    args = p.parse_args()
    try:
        test(args.url.rstrip('/'), args.version)
    except (OSError, ValueError) as err:
        p.error(str(err))
