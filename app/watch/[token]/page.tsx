import { SecretWatch } from "@/components/secret-watch";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SecretWatch token={token} />;
}
