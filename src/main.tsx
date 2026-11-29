import { render } from 'preact';
import './activities';
import './styles/activities.css';
import './styles/teacher.css';
import './styles/kid.css';
import './styles/print.css';
import { book1Units } from './content/bookData';
import { LocalProgressStore } from './store/localStore';
import { App } from './app/App';

const store = new LocalProgressStore();

render(<App store={store} units={book1Units} />, document.getElementById('app')!);
