// Optional hardware-backed run for Windows release checks. Keep the
// software path for repeatability and for hosts without a GPU.
export function graphicsArgs(forceSoftware=false){
  const common=['--disable-background-networking','--mute-audio'];
  if(process.platform==='win32' && process.env.RING_QA_D3D==='1')
    return [...common,'--use-gl=angle','--use-angle=d3d11'];
  return [...common,'--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
    ...(forceSoftware?['--use-gl=angle','--use-angle=swiftshader']:[])];
}
