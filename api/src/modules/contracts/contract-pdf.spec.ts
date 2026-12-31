import { PDFDocument } from 'pdf-lib';
import { sha256Hex } from './domain/contract-integrity';
import { ContractPdfInput, renderContractPdf, sealContractPdf } from './contract-pdf';

const input = (overrides: Partial<ContractPdfInput> = {}): ContractPdfInput => ({
  title: 'Contrat de location de véhicule',
  number: 'CT-7K3M9QXA',
  version: 1,
  language: 'fr',
  generatedAt: new Date('2026-10-30T10:15:00Z'),
  sections: [
    { title: 'Les parties', body: 'Le propriétaire : Koffi Mensah.\nLe locataire : Awa Koné.' },
    { title: 'Prix', body: 'Total : 175 000 FCFA, caution comprise — “guillemets” ’ œ' },
  ],
  ...overrides,
});

const pageCount = async (pdf: Buffer) => (await PDFDocument.load(pdf)).getPageCount();

describe('Document PDF du contrat (MFC-07A §5 génération PDF, MFC-07G intégrité)', () => {
  it('produit un PDF', async () => {
    const pdf = await renderContractPdf(input());
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(await pageCount(pdf)).toBe(1);
  });

  it('est reproductible : même contenu, même empreinte', async () => {
    const [a, b] = await Promise.all([renderContractPdf(input()), renderContractPdf(input())]);
    expect(sha256Hex(a)).toBe(sha256Hex(b));
  });

  it('toute différence de contenu change l’empreinte', async () => {
    const a = await renderContractPdf(input());
    const b = await renderContractPdf(input({ version: 2 }));
    expect(sha256Hex(a)).not.toBe(sha256Hex(b));
  });

  it('accepte les caractères hors de la police standard sans échouer', async () => {
    const pdf = await renderContractPdf(
      input({ sections: [{ title: 'Avenant', body: 'Fin : 04/11 → 05/11  🚗 ok' }] }),
    );
    expect(await pageCount(pdf)).toBe(1);
  });

  it('pagine un contenu long', async () => {
    const long = Array.from({ length: 120 }, (_, i) => `Ligne ${i} : ${'clause '.repeat(20)}`).join(
      '\n',
    );
    const pdf = await renderContractPdf(input({ sections: [{ title: 'Long', body: long }] }));
    expect(await pageCount(pdf)).toBeGreaterThan(2);
  });

  it('scelle le document signé avec une page de certificat de signature', async () => {
    const original = await renderContractPdf(input());
    const certificate = {
      language: 'fr' as const,
      sealedAt: new Date('2026-10-31T08:00:00Z'),
      documentSha256: sha256Hex(original),
      lines: ['Locataire : Awa Koné, signé le 31/10/2026 à 08:59, code SMS, IP 41.138.*.*'],
    };
    const sealed = await sealContractPdf(original, certificate);
    const again = await sealContractPdf(original, certificate);
    expect(await pageCount(sealed)).toBe(2);
    expect(sha256Hex(sealed)).toBe(sha256Hex(again));
    expect(sha256Hex(sealed)).not.toBe(sha256Hex(original));
  });

  it('scelle dans la langue du contrat', async () => {
    const original = await renderContractPdf(input({ language: 'en' }));
    const certificate = { sealedAt: new Date(), documentSha256: 'a', lines: [] };
    const [english, french] = await Promise.all(
      (['en', 'fr'] as const).map((language) =>
        sealContractPdf(original, { ...certificate, language }),
      ),
    );
    expect(sha256Hex(english)).not.toBe(sha256Hex(french));
  });
});
