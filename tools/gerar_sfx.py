# tools/gerar_sfx.py
# Gera os efeitos sonoros do Dino IA por SÍNTESE (Python puro, stdlib):
# WAVs mono 16-bit 22050 Hz, estilo 8-bit/retro, em assets/sfx/.
# Não há dependência de áudio no projeto nem modelo de áudio: os sons são
# fórmulas (quadrada/serra/triângulo + ruído determinístico), regeneráveis
# a qualquer momento com `python tools/gerar_sfx.py`.
#
# Cada efeito é uma lista de notas (freq inicial, freq final, duração, forma
# de onda, volume, ruído). Notas tocadas em sequência; o resultado é
# normalizado para pico 0.7 e recebe fade-out de ~4 ms para não estalar.

import math
import os
import random
import struct
import wave

SR = 22050
SAIDA = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sfx')


def quadrada(p):
    return 1.0 if (p % 1.0) < 0.5 else -1.0


def serra(p):
    return 2.0 * (p % 1.0) - 1.0


def triangulo(p):
    x = p % 1.0
    return 4.0 * x - 1.0 if x < 0.5 else 3.0 - 4.0 * x


def seno(p):
    return math.sin(2.0 * math.pi * p)


ONDA = {'quadrada': quadrada, 'serra': serra, 'triangulo': triangulo, 'seno': seno}


def sintetizar(notas, semente=7):
    rng = random.Random(semente)
    amostras = []
    fase = 0.0
    for (f0, f1, dur, forma, vol, ruido) in notas:
        fn = ONDA[forma]
        n = max(1, int(dur * SR))
        for i in range(n):
            u = i / n
            freq = f0 + (f1 - f0) * u
            fase += freq / SR
            s = fn(fase)
            if ruido > 0:
                s = s * (1.0 - ruido) + (rng.random() * 2.0 - 1.0) * ruido
            # envelope: ataque de 2 ms + sustain + release de 6 ms (anti-clique)
            ataque = min(1.0, i / max(1, int(0.002 * SR)))
            release = min(1.0, (n - i) / max(1, int(0.006 * SR)))
            amostras.append(s * vol * ataque * release)
    return amostras


def salvar(nome, amostras):
    pico = max((abs(s) for s in amostras), default=1.0) or 1.0
    ganho = 0.7 / pico
    dados = bytearray()
    for s in amostras:
        v = max(-1.0, min(1.0, s * ganho))
        dados += struct.pack('<h', int(v * 32767))
    caminho = os.path.join(SAIDA, nome + '.wav')
    with wave.open(caminho, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(dados))
    print(f'{nome}.wav  {len(amostras) / SR:.2f}s  {len(dados) // 1024} KB')


EFEITOS = {
    # blip subindo rápido (pulo)
    'pulo': [(420, 900, 0.09, 'quadrada', 0.6, 0.0)],
    # blip mais alto/brilhante (2º pulo)
    'pulo-duplo': [(700, 1500, 0.10, 'quadrada', 0.6, 0.05)],
    # tom curto descendo (pouso no chão)
    'pouso': [(200, 90, 0.06, 'triangulo', 0.5, 0.3)],
    # duas notas ascendentes (moeda coletada)
    'moeda': [(988, 988, 0.05, 'quadrada', 0.6, 0.0), (1319, 1319, 0.09, 'quadrada', 0.6, 0.0)],
    # whoosh grave subindo (boost)
    'boost': [(220, 900, 0.30, 'serra', 0.6, 0.35)],
    # impacto grave + ruído (batida em obstáculo)
    'batida': [(160, 60, 0.16, 'quadrada', 0.7, 0.5)],
    # arpejo descendente triste (game over)
    'game-over': [(392, 392, 0.12, 'quadrada', 0.6, 0.0), (311, 311, 0.12, 'quadrada', 0.6, 0.0),
                  (233, 233, 0.25, 'quadrada', 0.6, 0.0)],
    # arpejo ascendente alegre (vitória/meta)
    'vitoria': [(523, 523, 0.09, 'quadrada', 0.6, 0.0), (659, 659, 0.09, 'quadrada', 0.6, 0.0),
                (784, 784, 0.09, 'quadrada', 0.6, 0.0), (1047, 1047, 0.20, 'quadrada', 0.6, 0.0)],
    # acorde metálico curto (escudo equipado)
    'escudo': [(880, 880, 0.12, 'triangulo', 0.55, 0.0), (1175, 1175, 0.12, 'triangulo', 0.55, 0.0)],
    # ruído + tom médio (escudo quebrando)
    'escudo-pop': [(600, 200, 0.12, 'quadrada', 0.6, 0.7)],
    # trinado ascendente (ímã equipado)
    'ima': [(500, 500, 0.05, 'quadrada', 0.5, 0.0), (700, 700, 0.05, 'quadrada', 0.5, 0.0),
            (900, 900, 0.05, 'quadrada', 0.5, 0.0), (1200, 1200, 0.08, 'quadrada', 0.5, 0.0)],
    # whoosh curto (objeto arremessado no chefão)
    'arremesso': [(700, 300, 0.12, 'serra', 0.55, 0.4)],
    # impacto médio (dano no chefão)
    'dano-chefe': [(300, 120, 0.14, 'quadrada', 0.65, 0.3)],
    # growl grave com ruído (sapo devorando)
    'devorar': [(120, 70, 0.45, 'serra', 0.7, 0.5)],
    # blip curto de UI (clique em botão)
    'clique': [(1000, 1000, 0.04, 'quadrada', 0.4, 0.0)],
}


def main():
    os.makedirs(SAIDA, exist_ok=True)
    for nome, notas in EFEITOS.items():
        salvar(nome, sintetizar(notas))
    print(f'pronto: {len(EFEITOS)} efeitos em {os.path.abspath(SAIDA)}')


if __name__ == '__main__':
    main()
