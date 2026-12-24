/** My picture, or the first letter of my name. */
export function Avatar({ picture, name }: { picture: string | null; name: string }) {
  return picture ? <img className="avatar" src={picture} alt="" /> : <i className="avatar" aria-hidden>{[...name][0]?.toUpperCase()}</i>;
}
