import { render } from 'preact';
import './activities';
import './styles/activities.css';
import './styles/teacher.css';
import { book1Units } from './content/bookData';
import { LocalProgressStore } from './store/localStore';
import { TeacherApp } from './teacher/TeacherApp';

const store = new LocalProgressStore();

render(<TeacherApp store={store} units={book1Units} />, document.getElementById('app')!);
