// A real isolated Game plus exact atlas, icon and animated texture checks.
export async function run(expected) {
    const checks=[], errors=[], captures=[];
    const check=(value,message)=>{if(!value)throw Error(message);checks.push(message);};
    addEventListener('error',event=>errors.push(event.message));
    addEventListener('unhandledrejection',event=>errors.push(String(event.reason)));
    const originalError=console.error;
    console.error=(...args)=>{errors.push(args.map(String).join(' '));originalError(...args);};
    const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
    const imageData=(image,flipY=false)=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});if(flipY){ctx.translate(0,c.height);ctx.scale(1,-1);}ctx.drawImage(image,0,0);return {canvas:c,ctx,pixels:ctx.getImageData(0,0,c.width,c.height).data};};
    const imageHash=async (image,flipY=false)=>{const d=imageData(image,flipY);return {width:image.width,height:image.height,rgbaSha256:await hash(d.pixels)};};
    const THREE=await import('three');
    const atlas=await import('/src/rendering/TextureAtlas.js'), ready=await atlas.atlasReady;
    const pixels=imageData(ready.image), atlasHashes={};
    // 1.7.1: bark sheets sit to the right of the original 16 columns, so the atlas may be wider;
    // every original tile keeps its rectangle and pixels (checked below).
    check(ready.image.width>=expected.width&&ready.image.width<=1024&&ready.image.height>=expected.height,'GPU atlas retains every original pixel row and column');
    check(JSON.stringify(Object.keys(atlas.ATLAS_TILES).slice(0,Object.keys(expected.tiles).length))===JSON.stringify(Object.keys(expected.tiles)),'All original texture names preserved');
    // Stare współrzędne pozostają stałe. Porównujemy także nowe rysunki z wynikiem z Node.
    for(const name of new Set([...Object.keys(expected.tiles), ...Object.keys(expected.patterns)])) {
        const tile=atlas.ATLAS_TILES[name];
        const {rgbaSha256,...rect}=expected.tiles[name]??{};
        if(expected.tiles[name]) check(JSON.stringify(tile)===JSON.stringify(rect),`${name}: original runtime UV rectangle`);
        const rgba=pixels.ctx.getImageData(tile.x*16,tile.y*16,(tile.w??1)*16,(tile.h??1)*16).data;
        atlasHashes[name]=await hash(rgba);
        // 1.28.0: ikonki owoców przerysowane na prośbę Kamila (tools/owoce_ikony.py).
        if(expected.patterns[name]) check(atlasHashes[name]===expected.patterns[name],`${name}: updated RGBA pixels`);
        else if(!expected.redrawn?.includes(name)) check(atlasHashes[name]===rgbaSha256,`${name}: original visible RGBA pixels`);
    }
    const {Game}=await import('/src/game/Game.js');
    const {Settings}=await import('/src/settings/Settings.js');
    const {CALM_WEATHER,calmWeather}=await import('/tools/fixtures/calm-weather.js');
    const {createWorldInfo}=await import('/src/storage/WorldStorage.js');
    const {TREE_NAMES}=await import('/src/blocks/trees.js');
    const {getBlockId}=await import('/src/blocks/BlockRegistry.js');
    const {PlayerModel,createPose}=await import('/src/player/PlayerModel.js');
    const {skinReady,skinTexture}=await import('/src/player/skin.js');
    const {createBlockIcons}=await import('/src/ui/BlockIcons.js');
    const {createTorchModel,disposeTorchModel,awaitTorchTextures}=await import('/src/rendering/TorchMaterial.js');
    const {TORCH_VARIANTS}=await import('/src/blocks/torches.js');
    const {newCampfire}=await import('/src/game/CampfireState.js');
    check(await skinReady!=='error','Player skin loads');
    const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
    renderer.info.autoReset=false;renderer.setSize(1280,800);document.body.append(renderer.domElement);
    const settings=new Settings();
    for(const [key,value] of Object.entries({...CALM_WEATHER,viewDistance:80,farTerrain:0,shadows:1,meteorites:false,plantWind:false,leafModel:'parts',fancyLeaves:true,lightShafts:false,bounceLight:false,showHand:false,volumeMusic:0,cloudCover:0,renderScale:100}))settings.set(key,value);
    const input=new Proxy({}, {get:(_,name)=>name==='consumeMouseDelta'?()=>({x:0,y:0}):()=>0});
    const info=createWorldInfo('Kontrola atlasów',42,'flat','developer');
    const game=await Game.start(renderer,input,null,info,settings);calmWeather(game);game.resize(1280,800);
    game.player.flying=true;game.time.speed=0;game.time.days=.43;game.world.setDistanceLod(false);
    const x0=-192,z0=-32;game.world.loadAround(x0+16,z0,5);const ground=game.world.getGroundY(x0,z0);
    for(const [i,name] of TREE_NAMES.entries()) {
        for(const [row,part] of ['log','log_stripped','planks','leaves'].entries()) {
            const type=`${name}_${part}`;check(getBlockId(type)>0,`${type}: preserved block`);
            game.world.setBlock(x0+i*3,ground+row,z0,type);
        }
        game.world.setBlock(x0+i*3,ground,z0+3,`${name}_sapling`);
    }
    for(const [i,type] of ['short_grass','tall_grass','fern','strawberry_bush_full','blackberry_bush_full','chili_bush_full','hazel_bush_full','blueberry_bush_full'].entries()) {
        check(getBlockId(type)>0,`${type}: plant fixture`);game.world.setBlock(x0+i*2,ground,z0+8,type);
    }
    const marker=new PlayerModel();marker.setPose(createPose());marker.place(new THREE.Vector3(x0+24,ground,z0+8),Math.PI);marker.setHeldBlock('blueberry');game.scene.add(marker.object);
    const torches=TORCH_VARIANTS.map((variant,i)=>{
        const color=variant.key??variant.color??(variant.texture==='torch'?'plain':variant.texture.slice(6));
        const model=createTorchModel(color);model.position.set(x0+i*1.8,ground,z0+12);game.scene.add(model);return model;
    });
    await awaitTorchTextures();
    const fire=newCampfire(x0+29,ground,z0+8);fire.logs=Array.from({length:6},()=>({wood:'bald_cypress',burn:.3}));fire.phase='burning';
    game.world.setBlock(fire.x,fire.y,fire.z,'campfire');game.campfires.fires.set(`${fire.x},${fire.y},${fire.z}`,fire);
    const until=Date.now()+15000;
    while(!game.campfires.renderer.fireTexture.image?.width&&Date.now()<until)await new Promise(r=>setTimeout(r,20));
    check(!!game.campfires.renderer.fireTexture.image?.width,'Campfire flame texture loads');
    const extraTextures={skin:await imageHash(skinTexture.image),campfire:await imageHash(game.campfires.renderer.fireTexture.image)};
    for(const [i,model] of torches.entries()){const texture=model.userData.torch.texture;extraTextures[TORCH_VARIANTS[i].texture]=await imageHash(texture.image,texture.userData.regionImageFlipped);}
    const icons=await createBlockIcons(), iconHashes={};
    const iconNames=[...new Set(['blueberry','strawberry','blackberry','chili_pepper','hazelnut','oak_firewood','bald_cypress_firewood','cherry_firewood','axe','pickaxe','shovel','stick',...TREE_NAMES.flatMap(name=>[`${name}_planks`,`${name}_firewood`])])];
    const iconCanvas=document.createElement('canvas');iconCanvas.width=768;iconCanvas.height=Math.ceil(iconNames.length/12)*128;
    const iconContext=iconCanvas.getContext('2d');iconContext.fillStyle='#dedede';iconContext.fillRect(0,0,iconCanvas.width,iconCanvas.height);iconContext.imageSmoothingEnabled=false;
    for(const [i,name] of iconNames.entries()) {
        check(icons.has(name),`${name}: inventory icon exists`);
        const image=new Image();image.src=icons.get(name);await image.decode();iconHashes[name]=await imageHash(image);
        iconContext.drawImage(image,(i%12)*64,Math.floor(i/12)*128,64,64);iconContext.fillStyle='#252525';iconContext.font='9px monospace';iconContext.fillText(name,(i%12)*64+2,Math.floor(i/12)*128+78,62);
    }
    // Projekcja odniesienia z osobnego PNG 16×16, bez atlasu i bez sąsiadów.
    const isolatedPlanks = {};
    for (const [name, png] of Object.entries(expected.planks)) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + png;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        for (const [matrix, opacity] of [
            [[2, 1, -2, 1, 32, 0], 0], [[2, 1, 0, 2, 0, 16], .2], [[2, -1, 0, 2, 32, 32], .4]
        ]) {
            ctx.setTransform(...matrix);
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(image, -.15, -.15, 16.3, 16.3);
            if (!opacity) continue;
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = 'rgba(0,0,0,' + opacity + ')';
            ctx.fillRect(-.15, -.15, 16.3, 16.3);
        }
        const rendered = new Image();
        rendered.src = canvas.toDataURL();
        await rendered.decode();
        isolatedPlanks[name] = await imageHash(rendered);
    }
    // Przegląd grafiki z gotowego atlasu. Każdy materiał zajmuje kwadrat 2×2.
    function preview(materials) {
        const cells = materials ? expected.surfaces : [
            ...expected.items, 'lamp', 'lamp_red', 'lamp_green', 'lamp_blue', 'lamp_purple'
        ].map(key => [key]);
        const cols = materials ? 8 : 10, step = materials ? 138 : 112;
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        canvas.width = cols * step + 32;
        canvas.height = Math.ceil(cells.length / cols) * step + 32;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#292a27';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (const [i, names] of cells.entries()) {
            const x = 16 + (i % cols) * step, y = 16 + Math.floor(i / cols) * step;
            if (!materials) {
                ctx.fillStyle = '#e7dab9';
                ctx.fillRect(x + 3, y + 3, step - 6, step - 6);
            }
            for (const [j, key] of names.entries()) {
                const tile = atlas.ATLAS_TILES[key];
                const size = materials ? 64 : 80, pad = materials ? 5 : 16;
                ctx.drawImage(ready.image, tile.x * 16, tile.y * 16, 16, 16,
                    x + pad + j % 2 * size, y + pad + Math.floor(j / 2) * size, size, size);
            }
        }
        return canvas.toDataURL('image/png').split(',')[1];
    }
    function treePreview() {
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        canvas.width = 4 * 324 + 12;
        canvas.height = Math.ceil(expected.trees.length / 4) * 148 + 12;
        ctx.fillStyle = '#181e1c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        for (const [i, tree] of expected.trees.entries()) {
            const x = 12 + i % 4 * 324, y = 12 + Math.floor(i / 4) * 148;
            ctx.fillStyle = '#303834';
            ctx.fillRect(x, y, 312, 136);
            ctx.fillStyle = '#f6edcd';
            ctx.font = '600 16px system-ui';
            ctx.fillText(tree.short, x + 10, y + 23);
            const bark = atlas.ATLAS_TILES[tree.id + '_log_bark'];
            ctx.drawImage(ready.image, bark.x * 16, bark.y * 16, 32, 32, x + 8, y + 32, 96, 96);
            const sample = tree.leaves.replace(/(\.png)?$/, '_pattern_2$1');
            const variant = tree.leaves === tree.variant && atlas.ATLAS_TILES[sample] ? sample : tree.variant;
            for (const [j, key] of [tree.leaves, variant].entries()) {
                const tile = atlas.ATLAS_TILES[key];
                ctx.fillStyle = '#c9d6cb';
                ctx.fillRect(x + 108 + j * 100, y + 32, 96, 96);
                ctx.drawImage(ready.image, tile.x * 16, tile.y * 16, 16, 16, x + 108 + j * 100, y + 32, 96, 96);
            }
        }
        return canvas.toDataURL('image/png').split(',')[1];
    }
    async function capture(name) {
        if(name==='trees')return treePreview();
        if(name==='icons')return iconCanvas.toDataURL('image/png').split(',')[1];
        if(name==='items'||name==='surfaces')return preview(name==='surfaces');
        game.time.days=name==='night'?.8:.43;
        const {eye,target}=['grove','stand','needles','orchard','canopy'].includes(name)
            ? (await import('./texture-atlas-forest.js')).prepareForest(game,name)
            : name==='garden'
            ? (await import('./texture-atlas-garden.js')).prepareGarden(game)
            : {eye:[x0+16,ground+7,z0+32],target:[x0+16,ground+2,z0+4]};
        game.player.pos.set(eye[0],eye[1]-1.6,eye[2]);game.update(0);game.world.updateMeshes();
        for(let i=0;i<4;i++){game.camera.position.set(...eye);game.camera.lookAt(...target);game.render();await new Promise(r=>setTimeout(r,0));}
        check(renderer.getContext().getError()===0,`${name}: no WebGL error`);
        check(!(renderer.info.programs??[]).some(p=>p.diagnostics?.runnable===false),`${name}: shaders compiled`);
        check(renderer.info.render.triangles>1000,`${name}: actual world rendered`);
        captures.push({name,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls});
        return renderer.domElement.toDataURL('image/png').split(',')[1];
    }
    return {capture,report:()=>({checks,errors,captures,atlasHashes,extraTextures,iconHashes,isolatedPlanks,
        textureRequests:performance.getEntriesByType('resource').filter(r=>/\.png(?:$|\?)/.test(r.name)).map(r=>({path:new URL(r.name).pathname,duration:r.duration})),
        renderer:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??renderer.getContext().RENDERER)}),
        stop:async()=>{torches.forEach(disposeTorchModel);marker.dispose();await game.stop({save:false});renderer.dispose();console.error=originalError;}};
}
