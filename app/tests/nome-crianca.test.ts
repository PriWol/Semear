import { describe, expect, it } from 'vitest';
import { MENSAGEM_NOME, nomeAparado } from '../src/domain/criancas';
import { MENSAGEM_NASCIMENTO, problemaDeNascimento } from '../src/domain/datas';

// TEL-6: nome vazio e data vazia têm mensagem em português, no lugar do balão nativo.
describe('nomeAparado', () => {
  it.each(['', '   ', '\t', ' '])('recusa %j', (nome) => {
    expect(nomeAparado(nome)).toBeNull();
  });
  it('apara os espaços e aceita 1 letra', () => {
    expect(nomeAparado(' Ana ')).toBe('Ana');
    expect(nomeAparado('A')).toBe('A');
  });
  it('a mensagem é a combinada com o Designer', () => {
    expect(MENSAGEM_NOME).toBe('Escreva o nome da criança.');
  });
});

describe('data de nascimento vazia', () => {
  it('tem mensagem em português', () => {
    const p = problemaDeNascimento('', new Date(2026, 10, 22, 12));
    expect(p).not.toBeNull();
    expect(MENSAGEM_NASCIMENTO[p!]).toMatch(/data de nascimento/i);
  });
});
