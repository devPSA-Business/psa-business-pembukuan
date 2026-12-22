/** Versi pratinjau berada di alamat web yang sama dengan versi asli, jadi kunci penyimpanannya harus dipisah. */
export const IS_PREVIEW = import.meta.env.MODE === 'preview';
export const storageKey = (name: string) => `${IS_PREVIEW ? 'pratinjau_' : ''}psa_business_${name}`;
