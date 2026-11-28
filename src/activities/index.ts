// Registers every built activity type. Import once at app start (and in tests).
import { registerActivity } from './registry';
import { PictureMatch } from './PictureMatch';
import { MissingLetters } from './MissingLetters';

registerActivity('pictureMatch', PictureMatch);
registerActivity('missingLetters', MissingLetters);
import { MapPrepositions } from './MapPrepositions';
registerActivity('mapPrepositions', MapPrepositions);
import { GrammarChoice } from './GrammarChoice';
import { ReadingQuestions } from './ReadingQuestions';
registerActivity('grammarChoice', GrammarChoice);
registerActivity('readingQuestions', ReadingQuestions);
import { Crossword } from './crossword/Crossword';
registerActivity('crossword', Crossword);
import { WritingTask } from './WritingTask';
registerActivity('writing', WritingTask);
