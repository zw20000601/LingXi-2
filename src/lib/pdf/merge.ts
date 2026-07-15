export async function mergePdfBuffers(buffers: Uint8Array[]) {
  const { mergePdfsWithGotenberg } = await import("@/lib/gotenberg/pdf");
  return mergePdfsWithGotenberg(
    buffers.map((bytes, index) => ({
      name: `input-${index + 1}.pdf`,
      bytes,
    })),
  );
}
