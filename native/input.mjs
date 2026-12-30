import { bindings, mouseCode } from '../src/input/bindings.js';

const physical = code => ({LeftBracket:'BracketLeft',RightBracket:'BracketRight',Apostrophe:'Quote'})[code] ?? code;
const polish = {a:'ą',c:'ć',e:'ę',l:'ł',n:'ń',o:'ó',s:'ś',x:'ź',z:'ż'};
const shifted = {'1':'!','2':'@','3':'#','4':'$','5':'%','6':'^','7':'&','8':'*','9':'(','0':')',
    '-':'_','=':'+',';':':',"'":'"',',':'<','.':'>','/':'?','[':'{',']':'}','\\':'|','`':'~'};
function character(e) {
    let key = e.key ?? '';
    if (key.length!==1) return '';
    if (e.altKey) key = polish[key.toLowerCase()] ?? key;
    return e.shiftKey ? (shifted[key] ?? key.toUpperCase()) : key;
}

// Zmiana trybu przez GlfwWindow.mode tworzy drugi kontekst GL. Modyfikacja
// obramowania tego samego okna zachowuje wszystkie tekstury i bufory świata.
export function controls({win,glfw},input,ui,overlay,actions,hidden) {
    let savedBounds, locked=false, pointer;
    const id = win.handle;
    glfw.setWindowSizeLimits(id,800,480,-1,-1);
    function fullscreen() {
        const m = win.getCurrentMonitor() || glfw.getPrimaryMonitor();
        if (!m) return;
        if (savedBounds) {
            glfw.setWindowAttrib(id,glfw.DECORATED,1);
            glfw.setWindowSize(id,savedBounds.width,savedBounds.height);
            glfw.setWindowPos(id,savedBounds.x,savedBounds.y);
            savedBounds = null;
        } else {
            savedBounds = {...glfw.getWindowPos(id), ...glfw.getWindowSize(id)};
            glfw.setWindowAttrib(id,glfw.DECORATED,0);
            glfw.setWindowPos(id,m.pos_x,m.pos_y);
            glfw.setWindowSize(id,m.width,m.height);
        }
    }
    function sync() {
        overlay.dirty = true;
        const play = ui.screen === 'game';
        input.enabled = play;
        input.reset();
        document.pointerLockElement = play ? input.element : null;
        if (locked === play) return;
        locked = play;
        if (!hidden) win.setInputMode(glfw.CURSOR,play ? glfw.CURSOR_DISABLED : glfw.CURSOR_NORMAL);
        pointer = null;
    }
    const coords = e => [e.x*overlay.w/innerWidth,e.y*overlay.h/innerHeight];
    win.on('mousemove',e=>{
        if (!locked) return ui.move(...coords(e));
        if (pointer) {
            input.mouseDeltaX += e.x - pointer.x;
            input.mouseDeltaY += e.y - pointer.y;
        }
        pointer = {x:e.x,y:e.y};
    });
    win.on('wheel',e=>{
        if (locked) input.wheelSteps -= Math.sign(e.deltaY);
        else { ui.scroll(-e.deltaY); overlay.dirty=true; }
    });
    win.on('mousedown',e=>{
        if (ui.screen === 'loading') return;
        overlay.dirty = true;
        if (!locked) return ui.click(...coords(e),e.button,e.shiftKey);
        const physical = mouseCode(e.button);
        if (!ui.key(bindings.logical(physical),'',e.shiftKey)) input.press(physical);
    });
    win.on('mouseup',e=>input.release(mouseCode(e.button)));
    win.on('keydown',e=>{
        if (ui.screen === 'loading') return;
        const code = physical(e.code);
        if (e.repeat && (!ui.field || code==='Escape' || code==='Enter' || code==='F11')) return;
        if (ui.field && e.ctrlKey && !e.altKey && code==='KeyV') {
            ui.textInput(glfw.getClipboardString(id)?.split(/[\r\n]/)[0]);
            overlay.dirty=true;
            return;
        }
        if (code==='F11') return fullscreen();
        if (code==='F2') return actions.screenshot();
        if (locked && code==='Escape') return actions.pause();
        overlay.dirty = true;
        if (ui.key(locked ? bindings.logical(code):code,character(e),e.shiftKey)) return;
        if (locked) input.press(code);
    });
    win.on('keyup',e=>input.release(physical(e.code)));
    return {sync,fullscreen};
}
