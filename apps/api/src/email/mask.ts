/** « olivier@gmail.com » → « o•••@gmail.com » : le journal ne garde pas l'adresse. */
export function maskEmail(address: string): string {
  const [local = '', domain = ''] = address.trim().toLowerCase().split('@');
  return `${local.charAt(0)}•••@${domain}`;
}

/** Une adresse plausible : une seule arobase, ni espace ni saut de ligne. */
export function isDeliverableEmail(address: string): boolean {
  return (
    address.length <= 254 &&
    /^[^\s@<>"',;:\()[\]]+@[^\s@<>"',;:\()[\]]+\.[^\s@<>"',;:\()[\]]+$/.test(
      address,
    )
  );
}
