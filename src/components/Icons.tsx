// Small inline icons (24×24, currentColor).
const P = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

export const IHome = () => <P d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z" />;
export const IStudio = () => <P d="M4 4h16v12H4zm2 2v8h12V6zm-2 12h16v2H4zm5-9.5 6 3.5-6 3.5z" />;
export const IRecap = () => <P d="M5 21V9h3v12zm5.5 0V3h3v18zM16 21v-8h3v8z" />;
export const IUser = () => <P d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9m0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5" />;
export const IPlus = () => <P d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />;
export const IUpload = () => <P d="M11 16V7.8l-3.6 3.6L6 10l6-6 6 6-1.4 1.4L13 7.8V16zm-6 4v-2h14v2z" />;
export const ISync = () => <P d="M12 4a8 8 0 0 1 7.4 5H17v2h6V5h-2v2.6A10 10 0 0 0 2 12h2a8 8 0 0 1 8-8m8 8a8 8 0 0 1-15.4 3H7v-2H1v6h2v-2.6A10 10 0 0 0 22 12z" />;
export const ITrash = () => <P d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z" />;
export const IClose = () => <P d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z" />;
export const ITrophy = () => <P d="M7 3h10v2h4v3a4 4 0 0 1-4.3 4A5 5 0 0 1 13 14.9V18h4v3H7v-3h4v-3.1A5 5 0 0 1 7.3 12 4 4 0 0 1 3 8V5h4zm0 4H5v1c0 1 .8 1.9 2 2zm10 0v3c1.2-.1 2-1 2-2V7z" />;
export const IGoogle = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9a6 6 0 0 1 0-12c1.9 0 3.1.8 3.8 1.5l2.6-2.5A9.6 9.6 0 0 0 12 2.4a9.6 9.6 0 0 0 0 19.2c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6z" /></svg>
);
export const IApple = () => <P d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.7 4.7 0 0 0-3.7-2c-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.2-4.1M13.9 5c.7-.8 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4" />;
export const IMail = () => <P d="M3 5h18v14H3zm2 2v.5l7 4.5 7-4.5V7zm0 2.9V17h14V9.9l-7 4.5z" />;
