import { tokenCard, size, contentType, alt } from "./card";

export { size, contentType, alt };

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return tokenCard(id);
}
