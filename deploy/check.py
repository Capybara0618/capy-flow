"""Check a static preview export and exercise release switching in a temporary directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import release
from release import HERE, check, check_names, read_tree, select, stage, verify


def rejected(fn, *args):
    try:
        fn(*args)
    except ValueError as err:
        print('PASS rejected:', err)
        return
    raise ValueError('应当拒绝此输入')


def main():
    source = HERE.parent / 'frontend' / 'out'
    files = read_tree(source)
    version = verify(files, 'preview')
    print('PASS', len(files), 'static files')
    rejected(verify, files, 'live')
    for extra in ['.env', 'src/page.tsx', 'font.ttf', '../extra.js', '_next/static/.env',
                  '_next/static/chunks/extra.js.map', '_preview/phone/index.html']:
        rejected(check_names, [*files, extra])
    rejected(check_names, [*files, 'index.html'])
    rejected(check_names, [n for n in files if n != '404.html'])
    stripped = {name:data for name,data in files.items() if not name.endswith('.css')}
    rejected(verify, stripped, 'preview')
    rejected(verify, {**files, 'robots.txt':b'User-agent: *\nDisallow: /\n'}, 'preview')
    rejected(verify, {**files, 'sitemap.xml':b'<urlset/>'}, 'preview')
    rejected(verify, {**files, 'me/index.html':files['index.html']}, 'preview')
    with TemporaryDirectory() as d, patch.object(release, 'HERE', Path(d)):
        root = Path(d) / 'runtime' / 'preview'
        select('preview', stage('preview', source))
        check(files == read_tree(root / version), '复制内容不一致')
        active = root / 'active.conf'
        first = active.read_bytes()
        rejected(select, 'preview', '../other')
        check(first == active.read_bytes(), '有误的版本不应切换')
        changed = Path(d) / 'changed'
        for name, data in files.items():
            path = changed / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data + (b' ' if name == 'index.html' else b''))
        second = stage('preview', changed)
        select('preview', second)
        check(active.read_text() == release.route_for(second, version), '缺少上一版的静态资源')
        select('preview', version)
        check(active.read_text() == release.route_for(version, second), '未切回首版')
        (root / second / 'index.html').write_text('broken')
        rejected(select, 'preview', second)
        check(active.read_text() == release.route_for(version, second), '错误版本改变了入口')
        print('PASS update, rollback and invalid version protection')


if __name__ == '__main__':
    main()
