import { fixtureDataAdapter } from './data';
import { FoundationWorkspace } from './FoundationWorkspace';

export default function FoundationPreview() {
  return <FoundationWorkspace adapter={fixtureDataAdapter}/>;
}
