// @types/qrcode has proven unreliable to install in Railway's build
// environment (the package directory silently never lands on disk despite
// npm's own internal state claiming it did — reproduced across multiple
// Node/npm versions and with the build cache fully disabled). We only use
// one function from this library, so a minimal ambient declaration avoids
// depending on that package's install succeeding at all.
declare module 'qrcode' {
  export function toDataURL(text: string): Promise<string>;
}
