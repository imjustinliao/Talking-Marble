// One set of icons: a 24 px grid, 1.75 px round strokes, in the colour of the words beside them. Brand marks are their own.
const Line = ({ d }: { d: string }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={d} /></svg>
);
const Mark = ({ d }: { d: string }) => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d={d} /></svg>;
export const CopyIcon = () => <Line d="M9.5 8h8A1.5 1.5 0 0 1 19 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 8 18.5v-9A1.5 1.5 0 0 1 9.5 8zM5 15.5v-10A1.5 1.5 0 0 1 6.5 4h8.5" />;
export const CheckIcon = () => <Line d="M5 12.5l4.5 4.5L19 7.5" />;
export const ResetIcon = () => <Line d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.2v4.3h4.3" />;
export const BookIcon = () => <Line d="M12 6.5C10.5 5.2 8 4.7 4.5 4.8v13c3.5-.1 6 .4 7.5 1.7 1.5-1.3 4-1.8 7.5-1.7v-13C16 4.7 13.5 5.2 12 6.5zM12 6.5v13" />;
export const MenuIcon = () => <Line d="M4.5 8.5h15M4.5 15.5h15" />;
export const CloseIcon = () => <Line d="M6.5 6.5l11 11M17.5 6.5l-11 11" />;
export const BackIcon = () => <Line d="M14.5 5.5L8 12l6.5 6.5" />;
export const NextIcon = () => <Line d="M9.5 5.5L16 12l-6.5 6.5" />;
export const ShuffleIcon = () => <Line d="M4 7.5h3.2c1.6 0 2.7.8 3.6 2.1l2.4 4.8c.9 1.3 2 2.1 3.6 2.1H20M17.5 13.5l3 3-3 3M4 16.5h3.2c1 0 1.8-.3 2.5-.9M14.3 8.4c.7-.6 1.5-.9 2.5-.9H20M17.5 4.5l3 3-3 3" />;
export const MicIcon = () => <Line d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7v3" />;
export const MicOffIcon = () => <Line d="M9 9.5v2a3 3 0 0 0 5 2.2M15 11V6.5a3 3 0 0 0-5.8-1M5.8 11.5a6.2 6.2 0 0 0 9.9 5M18.2 11.5c0 .8-.1 1.5-.4 2.2M12 17.7v3M4.5 4l15 16" />;
export const HangIcon = () => <Mark d="M12 9.3c-3 0-5.7.8-7.8 2.3-.9.7-1.3 1.8-1.1 2.9l.2 1.1c.1.7.8 1.2 1.5 1.1l2.8-.4c.6-.1 1-.6 1.1-1.2l.2-1.7a11 11 0 0 1 6.2 0l.2 1.7c.1.6.5 1.1 1.1 1.2l2.8.4c.7.1 1.4-.4 1.5-1.1l.2-1.1c.2-1.1-.2-2.2-1.1-2.9A13.2 13.2 0 0 0 12 9.3z" />;
export const SendIcon = () => <Line d="M12 19V5.5M6 11.3l6-5.8 6 5.8" />;
export const GitHubIcon = () => <Mark d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />;
export const XIcon = () => <Mark d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.18h1.7L7.4 4.73H5.58z" />;
