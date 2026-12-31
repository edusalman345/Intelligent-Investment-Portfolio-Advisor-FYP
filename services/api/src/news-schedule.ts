// Startup collection is awaited so the first authenticated read sees completed runs.
export async function scheduleNews(collect:()=>Promise<void>) {
  let running:Promise<void>|undefined;
  function poll() {
    running ??= collect()
      .catch(()=>{process.stderr.write('News collection or event processing unavailable.\n');})
      .finally(()=>{running=undefined;});
    return running;
  }
  await poll();
  const timer=setInterval(poll,15*60_000);
  timer.unref();
  return {stop:async()=>{clearInterval(timer);await running;}};
}
