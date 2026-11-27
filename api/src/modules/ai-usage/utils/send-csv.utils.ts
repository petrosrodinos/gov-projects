import type { Response } from 'express';

/** Streams a generated CSV as a download; `X-Export-Truncated` tells the client the row cap was hit. */
export const sendCsv = (res: Response, file: { filename: string; csv: string; truncated: boolean }) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
    res.setHeader('X-Export-Truncated', String(file.truncated));
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Truncated');
    res.send(file.csv);
};
