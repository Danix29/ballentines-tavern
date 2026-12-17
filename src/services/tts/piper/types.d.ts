declare module '@diffusionstudio/piper-wasm/build/piper_phonemize.js' {
  interface PhonemizerModule { callMain(args: string[]): void }
  export default function createPiperPhonemize(options: {
    print(line: string): void;
    printErr(line: string): void;
    locateFile(file: string): string;
  }): Promise<PhonemizerModule>;
}
