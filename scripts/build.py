#!/usr/bin/env python3
"""Build a portable static portfolio from Pages CMS JSON files.

No server or API key is required. Only published content is emitted. HTML is
sanitized, local images are resized, and output links are checked before exit.
"""
from __future__ import annotations

import hashlib
import html
from html.parser import HTMLParser
from io import BytesIO
import json
import os
from pathlib import Path
import re
import shutil
from urllib.parse import unquote, urlsplit
from datetime import date

from PIL import Image, ImageCms, ImageOps

BASE = Path(__file__).resolve().parents[1]
DIST = BASE / 'dist'
IMAGE_CACHE: dict[str, dict] = {}
ALLOWED = {'p', 'br', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i',
           'u', 's', 'del', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure',
           'figcaption', 'hr', 'pre', 'code', 'table', 'thead', 'tbody', 'tfoot',
           'tr', 'th', 'td', 'sup', 'sub'}
DROP = {'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template'}
VOID = {'br', 'hr', 'img'}
CATEGORIES = {'works': 'works', 'sketch': 'drawing'}
LEGACY_WORK_IDS = {
    '2': 'back-of-head',
    '3': 'sunday-marathon',
    '4': 'bossa-nova-trio',
    '5': 'stretching-journey',
    '6': 'grrrrr',
}
SRGB_PROFILE = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB'))


def esc(value) -> str:
    return html.escape(str(value or ''), quote=True)


def root_for(path: str) -> str:
    depth = len(Path(path).parts) - 1
    return '../' * depth


def read_json(path: Path) -> dict:
    value = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(value, dict):
        raise ValueError(f'{path.relative_to(BASE)} must contain a JSON object')
    return value


def safe_url(value: str, root: str, image: bool = False) -> str:
    value = str(value or '').strip()
    if not value or re.search(r'[\x00-\x20\\]', value) or value.startswith('//'):
        return ''
    try:
        parsed = urlsplit(value)
    except ValueError:
        return ''
    if parsed.scheme:
        allowed = {'https', 'http'} if image else {'https', 'http', 'mailto', 'tel'}
        return value if parsed.scheme.lower() in allowed else ''
    if value.startswith('#'):
        return value if not image else ''
    path = unquote(parsed.path)
    if path.startswith('/media/') or path.startswith('media/'):
        return root + image_info(path)['large']
    if path.startswith('/'):
        path = path.lstrip('/')
        if not path:
            path = 'index.html'
        elif not Path(path).suffix:
            path = path.rstrip('/') + '/index.html'
        return root + path + (('?' + parsed.query) if parsed.query else '') + (('#' + parsed.fragment) if parsed.fragment else '')
    # File names in uploaded media are handled above. Relative user links remain
    # relative, and the build's output link checker catches missing destinations.
    if any(part == '..' for part in Path(path).parts):
        return ''
    return value


def image_info(value: str) -> dict:
    key = unquote(urlsplit(str(value)).path).lstrip('/')
    if key in IMAGE_CACHE:
        return IMAGE_CACHE[key]
    if not key.startswith('media/'):
        raise ValueError(f'Local images must be in media/: {value!r}')
    source = (BASE / key).resolve()
    media_root = (BASE / 'media').resolve()
    if not source.is_relative_to(media_root) or not source.is_file():
        raise ValueError(f'Missing or unsafe image: {value!r}')
    digest = hashlib.sha256(source.read_bytes()).hexdigest()[:14]
    output_dir = DIST / 'assets' / 'images'
    output_dir.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as original:
        if getattr(original, 'n_frames', 1) > 1:
            raise ValueError(f'Animated uploads are not supported; export a still image first: {key}')
        image = ImageOps.exif_transpose(original)
        alpha = image.convert('RGBA').getchannel('A') if 'A' in image.getbands() or 'transparency' in image.info else None
        profile = original.info.get('icc_profile')
        if profile:
            try:
                source_profile = ImageCms.ImageCmsProfile(BytesIO(profile))
                profile_space = source_profile.profile.xcolor_space.strip()
                source_mode = {'RGB': 'RGB', 'CMYK': 'CMYK', 'GRAY': 'L', 'Lab': 'LAB', 'LAB': 'LAB'}.get(profile_space)
                if source_mode is None:
                    raise ValueError(f'Unsupported embedded color space: {profile_space}')
                # Some exported grayscale JPEGs carry an RGB profile. Match the
                # pixel mode to the profile before asking LittleCMS to transform.
                profile_input = image if image.mode == source_mode else image.convert(source_mode)
                image = ImageCms.profileToProfile(profile_input, source_profile, SRGB_PROFILE, outputMode='RGB')
            except (ImageCms.PyCMSError, ValueError, OSError) as error:
                raise ValueError(f'Cannot convert the embedded image color profile to sRGB: {key}') from error
        else:
            image = image.convert('RGB')
        if alpha is not None:
            image.putalpha(alpha)
        width, height = image.size
        versions = []
        for target in (680, 1600, 2400):
            resized = image.copy()
            # Bound thumbnails on both axes. Long comics need their full width
            # in detail views, up to the WebP dimension limit.
            resized.thumbnail((target, 680 if target == 680 else 16383), Image.Resampling.LANCZOS)
            name = f'{digest}-{resized.width}x{resized.height}.webp'
            if not (output_dir / name).exists():
                resized.save(output_dir / name, 'WEBP', quality=88, method=6, icc_profile=SRGB_PROFILE.tobytes())
            versions.append((f'assets/images/{name}', resized.width))
    result = {'small': versions[0][0], 'large': versions[1][0], 'full': versions[2][0],
              'width': width, 'height': height, 'versions': versions}
    IMAGE_CACHE[key] = result
    return result


def image_tag(value: str, alt: str, root: str, *, card=False, eager=False, css='', sizes=None) -> str:
    parsed = urlsplit(str(value or ''))
    if parsed.scheme:
        url = safe_url(value, root, True)
        return f'<img class="{esc(css)}" src="{esc(url)}" alt="{esc(alt)}" loading="lazy">' if url else ''
    info = image_info(value)
    # Width descriptors must be unique if the uploaded original is small.
    variants = {}
    for path, width in info['versions']:
        variants.setdefault(width, path)
    srcset = ', '.join(f'{root}{path} {width}w' for width, path in variants.items())
    src = root + info['small' if card else 'large']
    sizes = sizes or ('(max-width: 680px) 50vw, (max-width: 1100px) 33vw, 25vw' if card else '(max-width: 900px) 94vw, 1100px')
    loading = 'eager' if eager else 'lazy'
    return f'<img class="{esc(css)}" src="{esc(src)}" srcset="{esc(srcset)}" sizes="{esc(sizes)}" width="{info["width"]}" height="{info["height"]}" alt="{esc(alt)}" loading="{loading}" decoding="async">'


class CleanHTML(HTMLParser):
    def __init__(self, root=''):
        super().__init__(convert_charrefs=True)
        self.root = root
        self.output = []
        self.blocked = []
        self.stack = []

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if self.blocked:
            if tag in DROP:
                self.blocked.append(tag)
            return
        if tag in DROP:
            if tag not in {'embed'}:
                self.blocked.append(tag)
            return
        if tag not in ALLOWED:
            return
        attributes = dict(attrs)
        if tag == 'img':
            src = attributes.get('src') or ''
            if not safe_url(src, self.root, True):
                return
            self.output.append(image_tag(src, attributes.get('alt', ''), self.root, css='body-image'))
            return
        clean = []
        if tag == 'a':
            href = safe_url(attributes.get('href') or '', self.root)
            if href:
                clean.append(('href', href))
            if href.startswith(('https:', 'http:')):
                clean.append(('rel', 'noopener noreferrer'))
        if attributes.get('title'):
            clean.append(('title', attributes['title']))
        for key in (('colspan', 'rowspan') if tag in {'td', 'th'} else ('start',) if tag == 'ol' else ()):
            val = attributes.get(key, '')
            if re.fullmatch(r'\d{1,3}', val):
                clean.append((key, val))
        attr_string = ''.join(f' {key}="{esc(value)}"' for key, value in clean)
        self.output.append(f'<{tag}{attr_string}>')
        if tag not in VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if self.blocked:
            if tag == self.blocked[-1]:
                self.blocked.pop()
            return
        if tag in self.stack:
            while self.stack:
                current = self.stack.pop()
                self.output.append(f'</{current}>')
                if current == tag:
                    break

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_data(self, data):
        if not self.blocked:
            self.output.append(esc(data))

    def rendered(self):
        while self.stack:
            self.output.append(f'</{self.stack.pop()}>')
        return ''.join(self.output)


def clean_html(value, root=''):
    parser = CleanHTML(root)
    parser.feed(str(value or ''))
    parser.close()
    return parser.rendered()


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.blocked = 0

    def handle_starttag(self, tag, attrs):
        if tag in DROP:
            self.blocked += 1
        if tag in {'p', 'br', 'li', 'h2', 'h3', 'blockquote'}:
            self.parts.append(' ')

    def handle_endtag(self, tag):
        if tag in DROP and self.blocked:
            self.blocked -= 1

    def handle_data(self, data):
        if not self.blocked:
            self.parts.append(data)


def plain(value):
    parser = PlainText()
    parser.feed(str(value or ''))
    return ' '.join(''.join(parser.parts).split())


def collection(name):
    records = []
    for path in sorted((BASE / 'content' / name).glob('*.json')):
        record = read_json(path)
        if record.get('draft', False) is True:
            continue
        if not str(record.get('title', '')).strip():
            raise ValueError(f'{path.name}: a title is required')
        record['slug'] = path.stem
        # Keep UTF-8 filenames intact: browsers encode URLs automatically and the
        # on-disk directory must keep the same Unicode spelling.
        record['path'] = ('work/' if name == 'drawings' else 'journal/') + path.stem + '/index.html'
        record['tags'] = [str(tag) for tag in (record.get('tags') or []) if str(tag).strip()]
        record['date'] = str(record.get('date') or '')[:10]
        if record['date']:
            date.fromisoformat(record['date'])
        if name == 'drawings' and not record.get('cover'):
            raise ValueError(f'{path.name}: a cover image is required')
        if name == 'drawings':
            record['category'] = record.get('category') or 'works'
            if record['category'] not in CATEGORIES:
                raise ValueError(f'{path.name}: category must be works or sketch')
        records.append(record)
    records.sort(key=lambda item: (item['date'], item['slug']), reverse=True)
    if name == 'drawings':
        records.sort(key=lambda item: float(item.get('order') or 0))
    return records


def date_markup(value):
    return f'<time datetime="{esc(value)}">{esc(value.replace("-", "."))}</time>' if value else ''


def tags_markup(tags):
    return '<div class="tags">' + ''.join(f'<span>#{esc(tag)}</span>' for tag in tags) + '</div>' if tags else ''


def summary(record):
    text = str(record.get('summary') or plain(record.get('body', '')))
    return text[:140] + ('…' if len(text) > 140 else '')


def data_attrs(record):
    return f'data-title="{esc(record["title"])}" data-tags="{esc(" ".join(record["tags"]))}" data-category="{esc(record.get("category", "journal"))}" data-description="{esc(summary(record))}"'


def gallery_page(drawings):
    filters = [('all', 'all'), ('works', 'works'), ('sketch', 'drawing')]
    controls = ''.join(f'<button type="button" class="filter-button{" active" if category == "all" else ""}" data-filter="{category}" aria-pressed="{"true" if category == "all" else "false"}">{label}</button>' for category, label in filters)
    cards = []
    for index, record in enumerate(drawings):
        cards.append(f'<article class="art-card" {data_attrs(record)}><a class="art-image-link" href="{esc(record["path"])}" aria-label="{esc(record["title"])} 작품 보기">{image_tag(record["cover"], record.get("alt") or record["title"], "", card=True, eager=index < 4, css="art-image")}</a><div class="art-caption"><h2><a href="{esc(record["path"])}">{esc(record["title"])}</a></h2><div class="art-meta"><span>{esc(CATEGORIES.get(record.get("category"), "works"))}</span>{date_markup(record["date"])}</div></div></article>')
    return '<h1 class="visually-hidden">works and drawing</h1><div class="gallery-toolbar list-toolbar"><div class="filters" role="group" aria-label="그림 분류">' + controls + f'</div><p id="result-count" class="visually-hidden" role="status">{len(drawings)}개의 그림</p></div><section id="gallery" class="gallery" aria-label="그림 목록">' + ''.join(cards) + '</section><p id="filter-empty" class="empty-state" hidden>아직 이 분류의 그림이 없습니다.</p>'


def legacy_post_page(drawings):
    # Only published records may appear in redirects or the no-JavaScript list.
    published = {record['slug']: record for record in drawings}
    destinations = [[legacy_id, published[slug]['path']]
                    for legacy_id, slug in LEGACY_WORK_IDS.items() if slug in published]
    links = '\n            '.join(
        f'<li><a href="{esc(record["path"])}">{esc(record["title"])}</a></li>'
        for record in drawings
    ) or '<li>현재 공개된 작품이 없습니다.</li>'
    values = {'LEGACY_DESTINATIONS': json.dumps(destinations), 'LEGACY_LINKS': links}
    template = (BASE / 'static' / 'post.html').read_text(encoding='utf-8')
    return re.sub(r'\{\{(LEGACY_DESTINATIONS|LEGACY_LINKS)\}\}',
                  lambda match: values[match.group(1)], template)


def journal_page(journals):
    cards = []
    for record in journals:
        path = '../' + record['path']
        cover_sizes = '(max-width: 760px) 90px, 130px'
        cover = f'<a class="journal-thumbnail" href="{esc(path)}" aria-label="{esc(record["title"])}">{image_tag(record["cover"], record["title"], "../", card=True, css="journal-cover", sizes=cover_sizes)}</a>' if record.get('cover') else ''
        cards.append(f'<article class="journal-card" {data_attrs(record)}><div class="journal-date">{date_markup(record["date"])}</div><div class="journal-content"><h2><a class="card-link" href="{esc(path)}">{esc(record["title"])}</a></h2><p class="journal-summary">{esc(summary(record))}</p>{tags_markup(record["tags"])}</div>{cover}</article>')
    return '<header class="page-intro liquid-page-intro"><p class="eyebrow blog-label">blog</p></header><section class="journal-sheet" aria-labelledby="journal-title"><header class="page-intro journal-intro"><h1 id="journal-title">일기와 메모</h1></header><div class="journal-toolbar"><label class="journal-search-label" for="journal-search">기록 찾기</label><input id="journal-search" type="search" placeholder="제목이나 태그로 찾기" autocomplete="off"><p id="result-count" class="result-count" role="status">' + str(len(journals)) + '개의 글</p></div><section class="journal-list" aria-label="blog 목록">' + ''.join(cards) + '</section><p id="filter-empty" class="empty-state" hidden>검색어와 일치하는 기록이 없습니다.</p></section>'


def picture_button(value, alt, caption, root, eager=False):
    url = safe_url(value, root, True)
    if not url:
        return ''
    if not urlsplit(value).scheme:
        url = root + image_info(value)['full']
    return f'<button type="button" class="image-button" data-lightbox data-src="{esc(url)}" data-caption="{esc(caption)}" aria-label="{esc(alt)} 크게 보기">{image_tag(value, alt, root, eager=eager)}</button>'


def detail_page(record, records, kind):
    root = root_for(record['path'])
    is_work = kind == 'work'
    heading = 'DRAWING' if is_work else 'blog'
    back = root + ('index.html#works' if is_work else 'journal/index.html')
    category = CATEGORIES.get(record.get('category'), '') if is_work else ''
    demo = '<p class="demo-note demo-notice">화면 구성을 보여 주는 예시 글입니다. 실제 일기가 아닙니다.</p>' if record.get('demo') else ''
    body = clean_html(record.get('body'), root)
    # The five imported works used their cover as an original artwork page.
    legacy = is_work and record.get('slug') in LEGACY_WORK_IDS.values()
    cover = record.get('cover') if record.get('showCoverInBody', legacy) is True else None
    cover_src = safe_url(cover, root, True) if cover else ''
    # Compare optimized image URLs, not arbitrary links or text in the editor.
    add_cover = bool(cover_src) and f' src="{esc(cover_src)}"' not in body
    if is_work:
        images = [value for value in (record.get('gallery') or []) if value]
        if cover_src:
            images = [value for value in images if safe_url(value, root, True) != cover_src]
        if add_cover:
            images.insert(0, cover)
        gallery = ''
        if images:
            gallery = '<div class="entry-gallery">' + ''.join('<figure class="work-figure">' + picture_button(value, record.get('alt') or record['title'], record['title'], root, eager=index == 0) + '</figure>' for index, value in enumerate(images)) + '</div>'
        main = gallery + f'<div class="entry-body">{body}</div>'
    else:
        feature = f'<figure class="journal-feature-image">{picture_button(cover, record["title"], record["title"], root, eager=True)}</figure>' if add_cover else ''
        main = f'<div class="entry-body">{demo}{feature}{body}</div>'
    index = records.index(record)
    neighbors = []
    if index > 0:
        item = records[index - 1]
        neighbors.append(f'<a class="entry-previous" href="{esc(root + item["path"])}"><span>이전 {"작업" if is_work else "기록"}</span><strong>{esc(item["title"])}</strong></a>')
    if index + 1 < len(records):
        item = records[index + 1]
        neighbors.append(f'<a class="entry-next" href="{esc(root + item["path"])}"><span>다음 {"작업" if is_work else "기록"}</span><strong>{esc(item["title"])}</strong></a>')
    metadata = (f'<span>{esc(category)}</span>' if category else '') + date_markup(record['date'])
    if is_work:
        category_links = []
        for value, label in CATEGORIES.items():
            active = record.get('category') == value
            current = ' aria-current="true"' if active else ''
            category_links.append(f'<a class="filter-button category-link{" active" if active else ""}" href="{esc(root + "index.html?category=" + value + "#works")}"{current}>{label}</a>')
        trail = '<nav class="detail-categories filters" aria-label="그림 분류">' + ''.join(category_links) + '</nav>'
    else:
        trail = f'<a class="breadcrumb" href="{esc(back)}">{heading} 목록</a>'
    return f'<div class="entry-layout {"work-entry" if is_work else "journal-entry"}"><div class="entry-trail"><div class="entry-trail-inner">{trail}</div></div><article class="reading-sheet"><header class="entry-heading"><h1>{esc(record["title"])}</h1><div class="entry-meta">{metadata}</div>{tags_markup(record["tags"])}</header>{main}</article><nav class="entry-navigation entry-nav" aria-label="다른 게시물"><a class="entry-back" href="{esc(back)}">목록으로</a>{"".join(neighbors)}</nav></div>'


def about_page(about, site):
    title = str(about.get('title') or '').strip()
    heading = f'<h1>{esc(title)}</h1>' if title else '<h1 class="visually-hidden">About</h1>'
    image = f'<div class="about-portrait">{image_tag(about["portrait"], about.get("name", ""), "../")}</div>' if about.get('portrait') else ''
    links = []
    if site.get('email') and re.fullmatch(r'[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+', site['email']):
        links.append(f'<a href="mailto:{esc(site["email"])}">{esc(site["email"])}</a>')
    social = safe_url(site.get('instagram', ''), '../')
    if social.startswith('https://'):
        links.append(f'<a href="{esc(social)}" rel="noopener noreferrer">Instagram</a>')
    contact = '<div class="about-contact"><h2>Contact</h2>' + ''.join(links) + '</div>' if links else ''
    return f'<header class="page-intro liquid-page-intro"><p class="eyebrow">ABOUT</p>{heading}</header><section class="about-layout reading-sheet"><div class="about-heading"><h2>{esc(about.get("name") or site["name"])}</h2><p>{esc(about.get("role") or site.get("role"))}</p>{image}</div><div class="about-copy"><div class="entry-body">{clean_html(about.get("body"), "../")}</div>{contact}</div></section>'


def hero_page():
    return '''<section class="liquid-hero" aria-label="navhooe 첫 화면">
  <div class="hero-wordmark">navhooe</div>
  <a class="hero-scroll" href="#works" aria-label="작품 목록으로 내려가기">scroll</a>
</section>'''


def admin_page():
    return '''<header class="page-intro"><p class="eyebrow">WRITE</p><h1>그림과 기록 올리기.</h1><p class="intro-copy">Pages CMS에서 그림을 올리고 글을 작성합니다.</p></header>
<section class="admin-panel"><h2>게시물 관리</h2><p>GitHub 계정으로 로그인한 뒤, 이 사이트의 저장소를 선택해 주세요. 처음 한 번 저장소 연결이 필요합니다.</p><a class="button button-primary" href="https://app.pagescms.org/" target="_blank" rel="noopener noreferrer">Pages CMS 열기</a><a class="button button-secondary" href="../image-prep/index.html">이미지 준비</a></section>
<section class="admin-steps"><h2>게시하는 순서</h2><ol><li><strong>그림 또는 blog 선택</strong><p>새 게시물을 만들고 제목과 날짜를 입력합니다.</p></li><li><strong>이미지와 본문 추가</strong><p>이미지 준비 화면에서 크기와 용량을 줄인 후 올릴 수 있습니다. 본문은 서식 편집기로 작성합니다.</p></li><li><strong>공개 여부 선택 후 저장</strong><p>“사이트에 아직 공개하지 않기”를 끄고 저장하면 자동 배포가 시작됩니다. 완료될 때까지 잠시 기다려 주세요.</p></li></ol><p class="admin-note">공개 저장소의 글과 그림은 원본 파일에서도 볼 수 있습니다. “아직 공개하지 않기”는 사이트 표시만 제어하며, 비밀글 기능이 아닙니다.</p><p class="admin-note">이 안내 화면 자체는 로그인 화면이 아닙니다. 편집 권한은 Pages CMS와 GitHub에서 확인합니다.</p></section>'''


class LinkCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {'href', 'src', 'data-src'} and value:
                self.links.append(value)
            elif key == 'srcset' and value:
                self.links.extend(part.strip().split()[0] for part in value.split(',') if part.strip())


def validate_links():
    broken = []
    checked = 0
    for file in DIST.rglob('*.html'):
        collector = LinkCollector()
        collector.feed(file.read_text(encoding='utf-8'))
        for raw in collector.links:
            parsed = urlsplit(raw)
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            path = unquote(parsed.path)
            target = (DIST / path.lstrip('/') if path.startswith('/') else file.parent / path).resolve()
            if target.is_dir():
                target = target / 'index.html'
            checked += 1
            if not target.is_relative_to(DIST.resolve()) or not target.is_file():
                broken.append(f'{file.relative_to(DIST)}: {raw}')
    if broken:
        raise ValueError('Broken local links:\n' + '\n'.join(sorted(set(broken))))
    return checked


def build():
    template_file = BASE / 'templates' / 'layout.html'
    if not template_file.exists():
        raise FileNotFoundError('templates/layout.html is required')
    template = template_file.read_text(encoding='utf-8')
    # Keep the background script and its styles on the same revision.
    assets = BASE / 'static' / 'assets'
    liquid_version = hashlib.sha256((assets / 'liquid.js').read_bytes() +
                                    (assets / 'liquid.css').read_bytes()).hexdigest()[:12]
    site = read_json(BASE / 'data' / 'site.json')
    about = read_json(BASE / 'content' / 'about.json')
    drawings = collection('drawings')
    journals = collection('journal')
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()
    IMAGE_CACHE.clear()
    static = BASE / 'static'
    if static.is_dir():
        shutil.copytree(static, DIST, dirs_exist_ok=True)
        for name in ('site.css', 'site.js'):
            if (DIST / name).is_file():
                (DIST / 'assets').mkdir(exist_ok=True)
                shutil.move(str(DIST / name), str(DIST / 'assets' / name))
    # Retain the original public image URLs alongside the optimized gallery.
    legacy_images = BASE / 'oldpic'
    if legacy_images.is_dir():
        shutil.copytree(legacy_images, DIST / 'oldpic', dirs_exist_ok=True)
    (DIST / 'post.html').write_text(legacy_post_page(drawings), encoding='utf-8')
    (DIST / '.nojekyll').write_text('', encoding='utf-8')
    url = str(os.environ.get('SITE_URL') or site.get('url') or '').strip().rstrip('/')
    if url and (urlsplit(url).scheme not in {'http', 'https'} or not urlsplit(url).netloc):
        raise ValueError('SITE_URL / site.url must be an absolute HTTP(S) URL')
    pages = [
        ('index.html', 'Drawing', 'drawing-page', 'drawing', gallery_page(drawings), site.get('description') or ''),
        ('journal/index.html', 'blog', 'journal-page', 'journal', journal_page(journals), '일기와 메모'),
        ('about/index.html', 'About', 'about-page', 'about', about_page(about, site), plain(about.get('body'))),
        ('admin/index.html', 'Write', 'admin-page', '', '<div class="utility-sheet reading-sheet">' + admin_page() + '</div>', '그림과 기록을 관리합니다.'),
        ('404.html', '페이지를 찾을 수 없습니다', 'error-page', '', '<section class="page-intro empty-state utility-sheet reading-sheet"><p class="eyebrow">404</p><h1>페이지를 찾을 수 없습니다.</h1><p>주소를 확인하거나 그림 목록에서 다시 시작해 주세요.</p><a class="button" href="index.html">그림 목록으로</a></section>', '페이지를 찾을 수 없습니다.'),
    ]
    for kind, records in (('work', drawings), ('journal', journals)):
        for record in records:
            pages.append((record['path'], record['title'], 'detail-page', 'drawing' if kind == 'work' else 'journal', detail_page(record, records, kind), summary(record)))
    for path, title, body_class, nav, content, description in pages:
        root = root_for(path)
        if path == '404.html' and url:
            # GitHub serves this file at the missing URL, which may be deeply
            # nested. An explicit production site URL keeps its links valid.
            root = url + '/'
            content = content.replace('href="index.html"', f'href="{esc(root)}index.html"')
        search = []
        for kind, records in (('work', drawings), ('journal', journals)):
            for record in records:
                search.append({'title': record['title'], 'type': kind, 'url': root + record['path'], 'description': summary(record), 'text': plain(record.get('body')), 'tags': record['tags'], 'date': record['date']})
        search_json = json.dumps(search, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
        canonical = (url + '/' + path).removesuffix('index.html') if url else ''
        values = {'TITLE': esc(f'{title} · {site["name"]}'), 'DESCRIPTION': esc(description), 'ROOT': root,
                  'CONTENT': content, 'BODY_CLASS': body_class, 'NAV_DRAWING': 'active' if nav == 'drawing' else '',
                  'NAV_JOURNAL': 'active' if nav == 'journal' else '', 'NAV_ABOUT': 'active' if nav == 'about' else '',
                  'SEARCH_DATA': search_json, 'SITE_NAME': esc(site['name']), 'SITE_ROLE': esc(site.get('role')),
                  'HERO': hero_page() if path == 'index.html' else '',
                  'LIQUID_VERSION': liquid_version,
                  'YEAR': str(date.today().year), 'CANONICAL': f'<link rel="canonical" href="{esc(canonical)}">' if canonical else ''}
        unresolved = [key for key in re.findall(r'\{\{([A-Z_]+)\}\}', template) if key not in values]
        if unresolved:
            raise ValueError(f'Unresolved layout placeholders: {unresolved}')
        # Replace only tokens from the layout, leaving literal {{...}} text in
        # authored posts unchanged.
        rendered = re.sub(r'\{\{([A-Z_]+)\}\}', lambda match: values[match.group(1)], template)
        target = DIST / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(rendered, encoding='utf-8')
    # Only public content enters the deployable folder. The source media,
    # metadata, CMS configuration, and drafts remain outside dist/.
    if url:
        urls = [(url + '/' + path).removesuffix('index.html') for path, *_ in pages if path not in {'404.html', 'admin/index.html'}]
        sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{esc(value)}</loc></url>' for value in urls) + '</urlset>'
        (DIST / 'sitemap.xml').write_text(sitemap, encoding='utf-8')
        (DIST / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {url}/sitemap.xml\n', encoding='utf-8')
    checked = validate_links()
    total_bytes = sum(path.stat().st_size for path in DIST.rglob('*') if path.is_file())
    print(f'Built {len(pages)} generated pages; {len(drawings)} artworks, {len(journals)} journals; {len(IMAGE_CACHE)} images optimized.')
    print(f'Validated {checked} local links. Output: dist/ ({total_bytes / 1024 / 1024:.2f} MiB).')


if __name__ == '__main__':
    build()
