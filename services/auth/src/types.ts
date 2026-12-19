// Types not tied to one module (the email helper in utils/)

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
};
