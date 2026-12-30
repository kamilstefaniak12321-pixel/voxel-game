import { parentPort, workerData } from 'node:worker_threads';
import { installBase } from './base.mjs';

installBase({ worker: true });
globalThis.postMessage = (data, transfer) => parentPort.postMessage(data, transfer);

// Port kolejkuje wiadomości aż do zakończenia asynchronicznego importu
// katalogów i rejestracji procedury obsługi przez konkretny generator.
await import(workerData);
parentPort.on('message', data => self.onmessage({ data }));
