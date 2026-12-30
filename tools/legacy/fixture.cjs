module.exports = async function fixture() {
    const req = indexedDB.open('voxel-game', 1);
    req.onupgradeneeded = () => {
        req.result.createObjectStore('worlds', { keyPath: 'id' });
        req.result.createObjectStore('chunks', { keyPath: ['worldId', 'cx', 'cz'] });
    };
    const db = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const tx = db.transaction(['worlds', 'chunks'], 'readwrite');
    for (const id of ['one', 'two']) {
        tx.objectStore('worlds').put({ id, name: 'Łąka ' + id, seed: 33, lastPlayed: id === 'one' ? 7 : 6 });
        for (let cx = -40; cx <= 40; cx++) {
            const blocks = cx % 2 ? Uint8Array.of(7) : Uint16Array.of(333);
            tx.objectStore('chunks').put({ worldId: id, cx, cz: -3, blocks });
        }
    }
    await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem('voxel-game-settings', '{"test":42}');
    localStorage.setItem('voxel-game-skin', 'test');
    localStorage.setItem('other', 'pomijamy');
};
