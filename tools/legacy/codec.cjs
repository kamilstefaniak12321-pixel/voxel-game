// Różne wersje V8 w starym programie i nowej grze nie współdzielą formatu
// binarnego. Most zapisuje stan jako JSON, z osobnym kodem dla tablic.
const types = [Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array];

exports.encode = data => JSON.stringify(data, (_, value) => {
    if (!ArrayBuffer.isView(value)) return value;
    const type = types.indexOf(value.constructor);
    if (type < 0) throw new Error('Nieobsługiwany format tablicy w zapisie.');
    return { __vrBuffer: type, base64: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64') };
});

exports.decode = text => JSON.parse(text, (_, value) => {
    if (!Number.isInteger(value?.__vrBuffer) || !types[value.__vrBuffer] || typeof value.base64 !== 'string') return value;
    const bytes = Uint8Array.from(Buffer.from(value.base64, 'base64'));
    return new types[value.__vrBuffer](bytes.buffer);
});
