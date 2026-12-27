// CAD decoder worker for the JetBrains host. The page's CSP forbids eval, and a
// blob worker would inherit it, but the upstream decoder's Embind bindings
// build functions at run time. The Java server serves this file with a policy
// that allows that here only; the page sends the decoder and the conversion
// code it fetched from the same server as the first message.
self.onmessage = ({ data }) => {
  self.onmessage = null;
  (0, eval)(String(data.code));
};
