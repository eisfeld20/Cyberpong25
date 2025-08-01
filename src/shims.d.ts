// TypeScript shim to allow importing TS modules without explicit .js in type positions.
// We compile with module ES2020 and load emitted JS from /dist via index.html.
// This file also removes the invalid ambient module declarations previously attempted.

declare module "*.png";
declare module "*.jpg";
declare module "*.mp3";
declare module "*.wav";