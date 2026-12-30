const musicDirectory = new URL('../assets/music/', import.meta.url);

// MusicManager obsługuje kolejność, pauzę, wyciszenia i głośność. Biblioteka
// audio nie ma elementu odtwarzacza. Wczytujemy asynchronicznie tylko aktualny
// utwór, a przy wznowieniu używamy tego samego bufora i pozycji w sekundach.
class NativeTrack extends EventTarget {
    #context;
    #output;
    #source = null;
    #loading = null;
    #offset = 0;
    #started = 0;
    #playId = 0;

    paused = true;
    ended = false;
    duration = NaN;
    readyState = 0;

    attach(context) {
        this.#context = context;
        this.#output = context.createGain();
        return this.#output;
    }

    get currentTime() {
        return this.#source
            ? Math.min(this.duration, this.#offset + this.#context.currentTime - this.#started)
            : this.#offset;
    }

    async #decode(url) {
        const { MUSIC_TRACKS } = await import('../src/audio/musicTracks.js');
        if (!MUSIC_TRACKS.some(({ file }) => new URL(file, musicDirectory).href === url)) {
            throw new Error('Nieznany plik muzyczny');
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error('Brak pliku muzycznego');
        // Dekoder utrzymuje natywny kontekst aż do zakończenia operacji.
        // Osobny kontekst pozwala nadal aktualizować pozycję gracza w 3D.
        const decoder = new OfflineAudioContext(2, 1, this.#context.sampleRate);
        return decoder.decodeAudioData(await response.arrayBuffer());
    }

    async play() {
        if (!this.paused) return;
        this.paused = false;
        this.ended = false;
        const id = ++this.#playId;
        const buffer = await (this.#loading ??= this.#decode(this.src));
        // W trakcie dekodowania gra mogła utracić fokus lub zmienić utwór.
        if (id !== this.#playId) return;
        this.duration = buffer.duration;
        this.readyState = 4;
        const source = this.#context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.#output);
        source.onended = () => {
            if (source !== this.#source) return;
            source.disconnect();
            this.#source = null;
            this.#offset = this.duration;
            this.paused = this.ended = true;
            this.dispatchEvent(new Event('ended'));
        };
        this.#started = this.#context.currentTime;
        this.#source = source;
        source.start(this.#started, this.#offset);
    }

    pause() {
        ++this.#playId;
        this.#offset = this.currentTime;
        this.paused = true;
        const source = this.#source;
        this.#source = null;
        if (source) {
            source.stop();
            source.disconnect();
        }
    }

    removeAttribute(name) {
        if (name === 'src') this.src = '';
    }

    load() {
        this.pause();
        this.#loading = null;
        this.#offset = 0;
        this.readyState = 0;
        this.duration = NaN;
        this.ended = false;
    }
}

export async function installAudio({ silent = false } = {}) {
    const { AudioContext, OfflineAudioContext } = await import('node-web-audio-api');
    class NativeContext extends AudioContext {
        constructor(options) {
            if (!silent) {
                try {
                    super(options);
                    return;
                } catch (error) {
                    console.warn('Brak wyjścia audio, gra będzie działać bez dźwięku.', error.message);
                }
            }
            super({ ...options, sinkId: { type: 'none' } });
        }

        createMediaElementSource(track) {
            return track.attach(this);
        }
    }

    globalThis.OfflineAudioContext = OfflineAudioContext;
    globalThis.Audio = NativeTrack;
    globalThis.AudioContext = NativeContext;
    if (globalThis.window && window !== globalThis) window.AudioContext = NativeContext;
}
