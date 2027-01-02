/* global console */
import process from 'node:process';
// Only the server owns the daily budget and can contact GNews.
if(process.argv.includes('--live')){
  console.error('Use News > Collect GNews on the authenticated local server. Direct requests disabled to protect the shared quota.');
  process.exitCode=1;
}else{
  console.log('Offline only. Search access does not attest 15 consecutive complete publication days.');
}
