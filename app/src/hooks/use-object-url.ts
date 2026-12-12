import { useEffect, useMemo } from "react";

/** Object URL for a blob, revoked when the blob changes or the component unmounts. */
export const useObjectUrl = (blob: Blob | null | undefined) => {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
};
