import { registerRootComponent } from 'expo';
import App from './App';

// The package.json points to index.ts; keep Expo's entry point explicit.
registerRootComponent(App);
