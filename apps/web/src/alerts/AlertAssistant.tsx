import { Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Field, Panel } from '../ui';
import { AlertReferences } from './AlertDetails';
import { answerQuestion, assistantConversations, assistantQuestions, type AlertDataset } from './model';

interface Turn {
  question: string;
  answer: ReturnType<typeof answerQuestion>;
}
interface Conversation {
  id: string;
  title: string;
  turns: readonly Turn[];
}

const resultLabels = {
  answered: 'Scripted response',
  insufficient: 'Insufficient evidence',
  unsupported: 'Unsupported question',
} as const;

export function AlertAssistant({ data, ownerId }: { data: AlertDataset; ownerId: string }) {
  const [conversations, setConversations] = useState<readonly Conversation[]>(() => assistantConversations.map(seed => ({
    id: seed.id, title: seed.title, turns: [{ question: seed.question, answer: answerQuestion(data, ownerId, seed.question) }],
  })));
  const [conversationId, setConversationId] = useState(conversations[0]?.id ?? '');
  const [question, setQuestion] = useState('');
  const active = conversations.find(conversation => conversation.id === conversationId);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pane = log.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }, [active]);

  function createConversation() {
    const id = 'local-' + conversations.length;
    setConversations(previous => [...previous, { id, title: 'New conversation ' + (previous.length - assistantConversations.length + 1), turns: [] }]);
    setConversationId(id);
    setQuestion('');
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = question.trim();
    if (!active || !prompt) return;
    const turn = { question: prompt, answer: answerQuestion(data, ownerId, prompt) };
    setConversations(previous => previous.map(item => item.id === active.id ? { ...item, turns: [...item.turns, turn] } : item));
    setQuestion('');
  }

  return <div className="alerts-chat">
    <Panel title="Conversations">
      <div className="alerts-body">
        <Field label="Conversation">
          <select value={conversationId} onChange={event => { setConversationId(event.target.value); setQuestion(''); }}>
            {conversations.map(conversation => <option value={conversation.id} key={conversation.id}>{conversation.title}</option>)}
          </select>
        </Field>
        <button className="button button-secondary" type="button" onClick={createConversation}>New conversation</button>
        <div className="alerts-prompts">
          <h3>Sample questions</h3>
          {assistantQuestions.map(prompt => <button type="button" className="button button-secondary" key={prompt}
            onClick={() => setQuestion(prompt)}>{prompt}</button>)}
        </div>
      </div>
    </Panel>
    <Panel title={active?.title ?? 'Conversation'} subtitle="Simulation · Replies use scripted sample evidence.">
      <div className="alerts-body">
        <div ref={log} role="log" aria-label="Conversation history" className="alerts-messages" tabIndex={0}>
          {active?.turns.length ? active.turns.map((turn, index) => <article key={index} className="alerts-turn">
            <div className="alerts-message alerts-question"><strong>You</strong><p>{turn.question}</p></div>
            <div className="alerts-message">
              <strong>{resultLabels[turn.answer.status]}</strong>
              <p>{turn.answer.text}</p>
              <AlertReferences references={turn.answer.citations}/>
            </div>
          </article>) : <p className="alerts-meta">Choose a sample question or enter your own.</p>}
        </div>
        <form onSubmit={send} className="alerts-composer">
          <Field label="Your question"><textarea rows={2} value={question} maxLength={400}
            onChange={event => setQuestion(event.target.value)}/></Field>
          <button type="submit" className="button button-primary" disabled={!active || !question.trim()}>
            <Send size={15} aria-hidden="true"/>Send
          </button>
        </form>
      </div>
    </Panel>
  </div>;
}
