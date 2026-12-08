#!/usr/bin/env python3
"""
Imagem de compartilhamento do link da v1 (estória #4): app/public/compartilhar.png, 1200x630.

Roda SÓ na máquina de quem mantém o app, nunca no build nem no app. O WhatsApp e outros apps leem
og:image de um PNG ou JPG com fundo; as gravuras do app são WebP com transparência (ADR 0035) e não
servem direto (o fundo transparente ficaria preto). Por isso este script monta uma imagem própria:
fundo --s-papel claro, a gravura do girassol (Besler, 1640, domínio público) à direita e o nome
"Semear" em Fraunces (licença OFL) à esquerda. A frase longa da proposta NÃO entra na imagem, para
não reproduzir um texto que muda: a descrição fica no og:description.

O original da gravura é conferido por SHA-256 (falha fechada), igual a scripts/gravuras.py, de onde
vem o tratamento (tinta sobre fundo transparente). O app só lê o PNG gerado; src/gravuras.ts registra
a origem e o SHA-256 do original e do PNG, e tests/compartilhar.test.ts confere o arquivo.

Uso (dentro de app/):
    pip install Pillow numpy
    python3 scripts/og_imagem.py --fonte caminho/Fraunces.ttf
A fonte é a variável oficial do Google Fonts (ofl/fraunces/Fraunces[SOFT,WONK,opsz,wght].ttf em
https://github.com/google/fonts); o texto da imagem usa o eixo de peso 600 (título) e 400 (linha de apoio).
O hash do PNG pode mudar entre versões do Pillow; se mudar, atualize sha256Png em src/gravuras.ts.
"""
import argparse
import os
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

import gravuras as g

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, "..", "public", "compartilhar.png")

LARGURA, ALTURA = 1200, 630
# Valores dos tokens do tema claro (tokens.css): --s-papel, --s-principal e --s-suave.
PAPEL = (0xFF, 0xFD, 0xF8)
PRINCIPAL = (0x35, 0x5E, 0x45)
SUAVE = (0x5D, 0x6A, 0x61)


def fonte(caminho, tamanho, peso):
    f = ImageFont.truetype(caminho, tamanho)
    # Eixos da Fraunces variável: opsz, wght, SOFT, WONK; só o peso muda.
    f.set_variation_by_axes([min(max(tamanho, 9), 144), peso, 0, 0])
    return f


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fonte", required=True, help="Fraunces variável (.ttf), da Google Fonts")
    ap.add_argument("--cache", default=os.path.join(tempfile.gettempdir(), "semear-gravuras"))
    args = ap.parse_args()
    os.makedirs(args.cache, exist_ok=True)

    cfg = g.GRAVURAS["girassol"]
    alfa = g.tratar("girassol", cfg, g.original("girassol", cfg, args.cache))
    altura_gravura = ALTURA - 2 * 40
    largura_gravura = round(alfa.width * altura_gravura / alfa.height)
    alfa = alfa.resize((largura_gravura, altura_gravura), Image.LANCZOS)

    folha = Image.new("RGB", (LARGURA, ALTURA), PAPEL)
    tinta = Image.new("RGB", alfa.size, g.TINTA_CLARA)
    folha.paste(tinta, (LARGURA - largura_gravura - 60, 40), alfa)

    desenho = ImageDraw.Draw(folha)
    desenho.text((90, 215), "Semear", font=fonte(args.fonte, 150, 600), fill=PRINCIPAL)
    desenho.text((94, 405), "Jornada para educar em casa", font=fonte(args.fonte, 38, 400), fill=SUAVE)

    # Poucas cores (papel, tinta e texto): a paleta reduz o arquivo sem perda visível.
    folha = folha.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    folha.save(SAIDA, "PNG", optimize=True)
    print(f"compartilhar.png  {os.path.getsize(SAIDA)} bytes  {LARGURA}x{ALTURA}  sha256 {g.sha256(SAIDA)}")


if __name__ == "__main__":
    sys.exit(main())
