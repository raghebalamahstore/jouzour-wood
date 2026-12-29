// The logo of the shop, carved in wood. The name is written beside it, so it needs no text of its own
export const Logo = ({ small = false, className = '' }: { small?: boolean; className?: string }) => (
  <img
    src={small ? '/logo-small.webp' : '/logo.webp'}
    width={small ? 168 : 640}
    height={small ? 168 : 640}
    alt=""
    loading={small ? 'eager' : 'lazy'}
    className={className}
  />
);
