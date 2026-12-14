import { ProcedureType } from 'generated/prisma';
import { extractEsidisSystemNumber, isInvitationOnly } from './procurement-mappings';

describe('isInvitationOnly', () => {
    it('flags negotiated procedures without prior publication', () => {
        expect(isInvitationOnly(ProcedureType.NEGOTIATED, 'Διαπραγμάτευση χωρίς προηγούμενη δημοσίευση')).toBe(true);
        expect(isInvitationOnly(ProcedureType.NEGOTIATED, 'ΔΙΑΠΡΑΓΜΑΤΕΥΣΗ ΧΩΡΙΣ ΠΡΟΗΓΟΥΜΕΝΗ ΔΗΜΟΣΙΕΥΣΗ')).toBe(true);
    });

    it('keeps open, direct-award and published negotiated procedures biddable', () => {
        expect(isInvitationOnly(ProcedureType.OPEN, 'Ανοικτή διαδικασία')).toBe(false);
        expect(isInvitationOnly(ProcedureType.DIRECT_AWARD, 'Απευθείας ανάθεση')).toBe(false);
        expect(isInvitationOnly(ProcedureType.NEGOTIATED, 'Ανταγωνιστική διαδικασία με διαπραγμάτευση')).toBe(false);
        expect(isInvitationOnly(ProcedureType.NEGOTIATED, null)).toBe(false);
    });
});

describe('extractEsidisSystemNumber', () => {
    it.each([
        ['Ο διαγωνισμός έλαβε Α/Α ΕΣΗΔΗΣ: 289485 και θα διεξαχθεί', '289485'],
        ['με Α/Α Συστήματος 301122 στην πλατφόρμα', '301122'],
        ['συστημικός αριθμός της διαδικασίας στο ΕΣΗΔΗΣ 245671.', '245671'],
        ['αριθμό συστήματος (Α/Α) 198765', '198765'],
    ])('reads %s', (text, expected) => {
        expect(extractEsidisSystemNumber(text)).toBe(expected);
    });

    it('ignores unrelated numbering', () => {
        expect(extractEsidisSystemNumber('Α/Α 1 Είδος: λογισμικό, ποσότητα 120000')).toBeNull();
        expect(extractEsidisSystemNumber('Προϋπολογισμός 142110 ευρώ')).toBeNull();
        expect(extractEsidisSystemNumber(null)).toBeNull();
    });
});
