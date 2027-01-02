// draco3dgltf ships no types. Both factories return opaque WASM modules that
// are only handed to gltf-transform.
declare module 'draco3dgltf' {
  const draco3d: {
    createDecoderModule(): Promise<unknown>;
    createEncoderModule(): Promise<unknown>;
  };
  export default draco3d;
}
