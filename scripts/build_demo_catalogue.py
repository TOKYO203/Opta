#!/usr/bin/env python3
"""Build OPTA's fictional demo catalogue assets and SQL seed.

Reads supabase/seed/demo_catalogue.json (curated CC0/Public Domain image metadata),
downloads and square-crops the images into apps/web/public/demo, and generates
supabase/seed/demo_catalogue.sql plus docs/DEMO_CATALOGUE_ASSETS.md.

This script only writes repository files. It never connects to Supabase.
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "supabase" / "seed" / "demo_catalogue.json"
IMAGE_DIR = ROOT / "apps" / "web" / "public" / "demo"
SQL_OUT = ROOT / "supabase" / "seed" / "demo_catalogue.sql"
CREDITS_OUT = ROOT / "docs" / "DEMO_CATALOGUE_ASSETS.md"
USER_AGENT = "OPTA-demo-catalogue/1.0 (contact: fondationoptimus@gmail.com)"


def sql(value: object) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def download(url: str, target: Path) -> None:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=90) as response:
        target.write_bytes(response.read())


def process_image(product: dict, force: bool = False) -> None:
    destination = IMAGE_DIR / product["image"]["file"]
    if destination.exists() and not force:
        return
    temp = destination.with_suffix(".download")
    download(product["image"]["thumb_url"], temp)
    try:
        with Image.open(temp) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            image = ImageOps.fit(image, (1000, 1000), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
            for box, radius in product.get("retouch", []):
                region = image.crop(tuple(box)).filter(ImageFilter.GaussianBlur(radius=radius))
                image.paste(region, tuple(box))
            image.save(destination, "JPEG", quality=84, optimize=True, progressive=True)
    finally:
        temp.unlink(missing_ok=True)


def build_sql(manifest: dict) -> str:
    base_url = manifest["public_base_url"].rstrip("/")
    lines: list[str] = [
        "-- OPTA demo catalogue seed.",
        "-- Requires 20261229130000_marketplace_demo_catalogue.sql to be applied first.",
        "-- All rows are explicitly marked is_demo = true and must be reviewed/removed before launch.",
        "-- This file only writes demo categories, products and images; it never touches real orders.",
        "begin;",
        "",
        "-- Categories",
        "insert into public.categories (id, name, slug, description, sort_order, is_active) values",
    ]
    category_values = []
    for category in manifest["categories"]:
        category_values.append(
            "  ({id}, {name}, {slug}, {description}, {sort_order}, true)".format(
                id=sql(category["id"]),
                name=sql(category["name"]),
                slug=sql(category["slug"]),
                description=sql(category["description"]),
                sort_order=sql(category["sort_order"]),
            )
        )
    lines.append(",\n".join(category_values))
    lines.append(
        "on conflict (slug) do update set name = excluded.name, description = excluded.description, "
        "sort_order = excluded.sort_order, is_active = true;"
    )
    lines.append("")

    lines += [
        "-- Products join categories by slug so the seed is safe when a category already exists.",
        "insert into public.products (",
        "  id, category_id, name, slug, short_description, description, product_type, origin,",
        "  price_mga, currency, compare_at_price_mga, discount_percent, stock_quantity, status,",
        "  cover_image_url, published_at, is_demo, is_featured, seller_profile_id",
        ")",
        "select",
        "  v.id, c.id, v.name, v.slug, v.short_description, v.description, v.product_type, v.origin,",
        "  round((v.base_price_mga::numeric * (100 - v.discount_percent)) / 100.0)::bigint,",
        "  'MGA',",
        "  case when v.discount_percent > 0 then v.base_price_mga else null end,",
        "  v.discount_percent, v.stock_quantity, 'published',",
        "  v.cover_image_url,",
        "  now() - (v.published_offset_hours || ' hours')::interval,",
        "  true, v.is_featured, null",
        "from (values",
    ]
    product_values = []
    for product in manifest["products"]:
        image_url = f"{base_url}/demo/{product['image']['file']}"
        product_values.append(
            "  ({id}::uuid, {category}, {name}, {slug}, {short}, {description}, {product_type}, {origin}, "
            "{base_price}::bigint, {discount}, {stock}, {is_featured}, {cover}, {offset})".format(
                id=sql(product["id"]),
                category=sql(product["category_slug"]),
                name=sql(product["name"]),
                slug=sql(product["slug"]),
                short=sql(product["short_description"]),
                description=sql(product["description"]),
                product_type=sql(product.get("product_type", "individual")),
                origin=sql(product.get("origin", "to_confirm")),
                base_price=sql(product["base_price_mga"]),
                discount=sql(product["discount_percent"]),
                stock=sql(product["stock_quantity"]),
                is_featured=sql(bool(product["is_featured"])),
                cover=sql(image_url),
                offset=sql(product["published_offset_hours"]),
            )
        )
    lines.append(",\n".join(product_values))
    lines.append(
        ") as v(id, category_slug, name, slug, short_description, description, product_type, origin, "
        "base_price_mga, discount_percent, stock_quantity, is_featured, cover_image_url, published_offset_hours)"
    )
    lines.append("join public.categories c on c.slug = v.category_slug")
    lines.append("on conflict (slug) do nothing;")
    lines.append("")

    lines += [
        "-- One image per demo product. Existing products are reused by slug; duplicate URLs are skipped.",
        "insert into public.product_images (id, product_id, url, alt_text, sort_order, is_cover)",
        "select v.image_id, p.id, v.url, v.alt_text, 0,",
        "  not exists (",
        "    select 1 from public.product_images existing",
        "    where existing.product_id = p.id and existing.is_cover = true",
        "  )",
        "from (values",
    ]
    image_values = []
    for product in manifest["products"]:
        image_url = f"{base_url}/demo/{product['image']['file']}"
        image_values.append(
            "  ({image_id}::uuid, {slug}, {url}, {alt})".format(
                image_id=sql(product["image"]["id"]),
                slug=sql(product["slug"]),
                url=sql(image_url),
                alt=sql(product["name"]),
            )
        )
    lines.append(",\n".join(image_values))
    lines.append(") as v(image_id, product_slug, url, alt_text)")
    lines.append("join public.products p on p.slug = v.product_slug")
    lines.append("where not exists (")
    lines.append("  select 1 from public.product_images existing")
    lines.append("  where existing.product_id = p.id and existing.url = v.url")
    lines.append(");")
    lines.append("")
    lines.append("commit;")
    lines.append("")
    return "\n".join(lines)


def build_credits(manifest: dict) -> str:
    lines = [
        "# Crédits des visuels du catalogue de démonstration",
        "",
        "Les visuels ci-dessous proviennent de fichiers CC0 ou du domaine public hébergés sur Wikimedia Commons.",
        "Ils sont utilisés pour illustrer des produits **fictifs** de démonstration. Chaque fiche produit porte la mention « Démo ».",
        "Les images sont recadrées au carré (1000 × 1000 px) pour homogénéiser les cartes et les fiches.",
        "",
        "| Produit fictif | Fichier local | Source | Licence | Auteur / crédit |",
        "| --- | --- | --- | --- | --- |",
    ]
    for product in manifest["products"]:
        image = product["image"]
        credit = (image.get("artist") or image.get("credit") or "Wikimedia Commons").replace("|", "\\|").replace("\n", " ")
        lines.append(
            f"| {product['name']} | `apps/web/public/demo/{image['file']}` | "
            f"[{image['source_title']}]({image['page_url']}) | {image['license']} | {credit} |"
        )
    lines += [
        "",
        "## Notes",
        "",
        "- Les fichiers sources sont disponibles sur Wikimedia Commons via les liens ci-dessus.",
        "- CC0 et domaine public ne nécessitent pas d'attribution obligatoire ; les crédits sont conservés par transparence.",
        "- Certains visuels montrent des produits ou des marques réelles : ils servent uniquement d'illustration de démonstration et ne doivent pas être présentés comme des produits commercialisés par OPTA.",
        "- Avant le lancement, retirer ou remplacer tous les visuels de démonstration et mettre à jour ce document.",
        "",
    ]
    return "\n".join(lines)


def main() -> int:
    force = "--force" in sys.argv
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    for index, product in enumerate(manifest["products"], start=1):
        process_image(product, force=force)
        if index % 10 == 0:
            print(f"images: {index}/{len(manifest['products'])}", flush=True)
        time.sleep(0.03)
    SQL_OUT.write_text(build_sql(manifest), encoding="utf-8")
    CREDITS_OUT.write_text(build_credits(manifest), encoding="utf-8")
    print(f"wrote {len(manifest['products'])} products")
    print(f"sql: {SQL_OUT}")
    print(f"credits: {CREDITS_OUT}")
    print(f"images: {IMAGE_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
