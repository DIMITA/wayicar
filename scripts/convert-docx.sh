#!/usr/bin/env bash
# Convertit récursivement les .docx du dossier source en markdown,
# en conservant l'arborescence. Usage :
#   scripts/convert-docx.sh <dossier_source> [dossier_sortie]
# Exemple :
#   scripts/convert-docx.sh ~/Documents/Cahier_des_charges_fonctionnel docs/cahier-des-charges

set -euo pipefail

SRC="${1:?Usage: $0 <dossier_source> [dossier_sortie]}"
OUT="${2:-docs/cahier-des-charges}"

if ! command -v pandoc >/dev/null 2>&1; then
  echo "pandoc introuvable. Installation : sudo apt install pandoc" >&2
  exit 1
fi

if [ ! -d "$SRC" ]; then
  echo "Dossier source introuvable : $SRC" >&2
  exit 1
fi

SRC="${SRC%/}"
count=0
failed=0

while IFS= read -r -d '' file; do
  rel="${file#"$SRC"/}"
  target="$OUT/${rel%.docx}.md"
  media_dir="$OUT/_media/${rel%.docx}"

  mkdir -p "$(dirname "$target")"
  if pandoc "$file" -f docx -t gfm --wrap=none --extract-media="$media_dir" -o "$target"; then
    count=$((count + 1))
  else
    echo "Échec : $file" >&2
    failed=$((failed + 1))
  fi
done < <(find "$SRC" -type f -name '*.docx' ! -name '~$*' -print0)

# Index navigable : un lien par fichier, regroupé par dossier.
INDEX="$OUT/INDEX.md"
{
  echo "# Index du cahier des charges"
  echo
  echo "Généré par scripts/convert-docx.sh. Ne pas éditer à la main."
  echo
  current=""
  while IFS= read -r f; do
    rel="${f#"$OUT"/}"
    dir="$(dirname "$rel")"
    if [ "$dir" != "$current" ]; then
      echo
      echo "## ${dir/#./(racine)}"
      echo
      current="$dir"
    fi
    echo "- [$(basename "${rel%.md}")]($(printf '%s' "$rel" | sed 's/ /%20/g'))"
  done < <(find "$OUT" -type f -name '*.md' ! -name 'INDEX.md' | sort)
} > "$INDEX"

echo "$count fichier(s) converti(s) vers $OUT, $failed échec(s). Index : $INDEX"
[ "$failed" -eq 0 ]
