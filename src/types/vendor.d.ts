/**
 * Libraries in public/lib/ are loaded with a <script> tag only when needed
 * (to keep start-up fast), so they arrive as globals. Declared loosely here.
 */
declare const JSZip: any;
declare const docx: any;
declare const html2canvas: (el: HTMLElement, options?: Record<string, unknown>) => Promise<HTMLCanvasElement>;
declare const qrcode: any;

interface Window {
  qrcode?: any;
  JSZip?: any;
  Module?: any;
}
