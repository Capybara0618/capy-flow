"""Check a static export, select it for Nginx, or restore a previous version."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
ORIGINS = {'preview': 'https://preflight.invalid', 'live': 'https://capyflow.cn'}
PAGES = {'index.html': '椰猪之家', 'me/index.html': '我 · 椰猪之家',
         '404.html': '页面未找到 · 椰猪之家', '404/index.html': '页面未找到 · 椰猪之家'}
REQUIRED = set(PAGES) | {'apple-touch-icon.png', 'icon.svg', 'icon-night.svg',
                         'robots.txt', 'sitemap.xml', 'share.jpg'}
STATIC = re.compile(r'_next/static/(?:chunks/[A-Za-z0-9_-]+\.(?:css|js)|'
                    r'media/(?:brand-(?:day|night)|words-(?:day|night)|greeting(?:-small)?|'
                    r'portrait-(?:day|night)|large-night21|listening-21|mobile-night21|mobile-21)'
                    r'\.[a-zA-Z0-9_-]+\.(?:webp|svg)|'
                    r'[A-Za-z0-9_-]+/_(?:buildManifest|clientMiddlewareManifest|ssgManifest)\.js)')
LIMIT = 12 * 1024 * 1024


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def digest(data):
    return sha256(data).hexdigest()


def check_names(names):
    check(len(names) <= 160 and len(set(n.casefold() for n in names)) == len(names),
          '文件过多或重名')
    for name in names:
        check(name in REQUIRED or STATIC.fullmatch(name), '非发布文件 ' + name)
    check(REQUIRED <= set(names), '缺少页面、图标、分享图或站点地图')


def read_tree(root):
    check(root.is_dir() and not root.is_symlink(), '请先构建并检查导出目录')
    paths = {}
    for p in root.rglob('*'):
        check(not p.is_symlink() and not getattr(p, 'is_junction', lambda: False)(), '不接受链接')
        if p.is_file():
            paths[p.relative_to(root).as_posix()] = p
    check_names(list(paths))
    check(sum(p.stat().st_size for p in paths.values()) <= LIMIT, '超出 V0.1 文件预算')
    return {n: p.read_bytes() for n, p in paths.items()}


def verify(files, track):
    check_names(list(files))
    url = ORIGINS[track]
    for name, value in files.items():
        check(value, '空文件 ' + name)
        if name.endswith(('.html', '.css', '.js', '.svg', '.txt', '.xml')):
            text = value.decode('utf8')
            check(not re.search(r'file:///(?:[A-Za-z]:|Users/|home/)', text), '含本机路径 ' + name)
            for term in ['/studio/', '/api/owner/', '/writing/', 'C:\\Users\\', 'PRIVATE KEY-----',
                         'http://127.0.0.1:3100', '/_preview/phone/', 'sourceMappingURL=data:']:
                check(term not in text, '含非公开内容 ' + name)
            if track == 'live':
                check('preflight.invalid' not in text, '含测试地址 ' + name)
            if name.endswith(('.html', '.css')):
                for ref in re.findall(r'/_next/static/[\w./-]+\.(?:js|css|webp|svg)', text):
                    check(ref[1:] in files, '缺少资源 ' + ref)
    ids = set()
    for page, title in PAGES.items():
        html = files[page].decode('utf8')
        check(re.search(r'<title[^>]*>'+re.escape(title)+r'</title>', html), '页面标题不匹配 ' + page)
        check('椰猪之家，回到首页' in html, '站标不匹配 ' + page)
        if page.startswith('404'):
            check('content="noindex"' in html and 'rel="canonical"' not in html, '错误页索引异常')
        else:
            address = url + ('/me/' if page.startswith('me/') else '/')
            for tag in ['rel="canonical" href="'+address+'"', 'property="og:url" content="'+address+'"',
                        'property="og:image" content="'+url+'/share.jpg"']:
                check(tag in html and 'content="noindex"' not in html, '规范网址或分享信息异常 ' + page)
        filing = re.findall(r'<a [^>]*href="https://beian\.miit\.gov\.cn/"[^>]*>(浙ICP备[0-9]+号-[1-9][0-9]*)</a>', html)
        if track == 'live':
            check(len(filing) == 1, '正式版各页均须包含带链接的网站备案号')
            ids.update(filing)
        else:
            check(not filing and '浙ICP备' not in html, '演练包不放备案号')
    check(len(ids) <= 1, '各页备案号不一致')
    check(re.findall(r'<loc>(.*?)</loc>', files['sitemap.xml'].decode()) == [url+'/', url+'/me/'],
          '站点地图地址错误')
    check(files['robots.txt'].decode().splitlines() == ['User-agent: *', 'Allow: /', 'Sitemap: '+url+'/sitemap.xml'],
          'robots.txt 不匹配')
    check(b'https://github.com/Capybara0618' in files['me/index.html'], '个人页链接不匹配')
    return digest(''.join(digest(files[n])+'  '+n+'\n' for n in sorted(files)).encode())[:20]


def stage(track, source):
    files = read_tree(source)
    version = verify(files, track)
    dest = HERE / 'runtime' / track / version
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=dest.parent) as temp:
            root = Path(temp)/'www'
            for name, data in files.items():
                p = root/name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(data)
            check(verify(read_tree(root), track) == version, '落盘校验失败')
            root.rename(dest)
    check(verify(read_tree(dest), track) == version, '已存版本内容不符')
    return version


def route_for(version, previous=None):
    fallback = 'return 404;'
    if previous:
        fallback = f'root /srv/versions/{previous};\n    try_files $uri =404;'
    return (f'root /srv/versions/{version};\n'
            f'location @previous {{\n    {fallback}\n}}\n')


def select(track, version):
    check(re.fullmatch(r'[a-f0-9]{20}', version), '版本标识错误')
    root = HERE/'runtime'/track
    check(verify(read_tree(root/version), track) == version, '版本内容已变化')
    active = root/'active.conf'
    previous = None
    if active.exists():
        current = active.read_text('ascii')
        roots = re.findall(r'^\s*root /srv/versions/([a-f0-9]{20});$', current, re.M)
        if roots:
            print('此前版本', roots[0])
            # Retain the preceding release on a repeated selection.
            previous = next((v for v in roots[:2] if v != version), None)
        if previous:
            try:
                intact = verify(read_tree(root/previous), track) == previous
            except (ValueError, OSError):
                intact = False
            if not intact:
                previous = None
                print('上一版不可用，跳过旧资源')
        if current == route_for(version, previous):
            print('当前版本', version)
            return
    with TemporaryDirectory(dir=root) as temp:
        draft = Path(temp)/'next.conf'
        draft.write_text(route_for(version, previous), encoding='ascii', newline='\n')
        os.replace(draft, active)
    print('已选版本', version)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('track', choices=ORIGINS)
    group = cli.add_mutually_exclusive_group()
    group.add_argument('--source', type=Path, help='指定导出的静态目录，默认 frontend/out')
    group.add_argument('--use', metavar='VERSION', help='切回指定的本地版本')
    args = cli.parse_args()
    source = args.source or HERE.parent / 'frontend' / 'out'
    try:
        version = args.use if args.use is not None else stage(args.track, source)
        select(args.track, version)
    except (OSError, ValueError) as err:
        cli.error(str(err))


if __name__ == '__main__':
    main()
