"use client";

import { useEffect, useRef, useState } from "react";
import { type RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../supabase-client";
import type { GamePlayerPresence } from "../game-platform/types";
import "./rpg-world.css";

type PlayerState = GamePlayerPresence;
type ThreeRuntime = { renderer: any; scene: any; camera: any; player: any; enemy: any; remote: Map<string, any>; resize: () => void; restoreDefeated: () => void; cleanup: () => void };

const PLAYER_ID = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "wanderer-" + Math.random().toString(36).slice(2);

export default function RPGWorldClient() {
  const mountRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const remoteRef = useRef<Map<string, PlayerState>>(new Map());
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [position, setPosition] = useState({ x: 0, z: 0 });
  const [health, setHealth] = useState(100);
  const [level, setLevel] = useState(1);
  const [xp, setXp] = useState(0);
  const [quest, setQuest] = useState<"available" | "active" | "complete">("available");
  const [dialogue, setDialogue] = useState("The old road is quiet. Speak with Elder Rowan near the lantern to begin your journey.");
  const [online, setOnline] = useState(1);
  const [multiplayer, setMultiplayer] = useState("Connecting to world channel…");
  const [playerName, setPlayerName] = useState("Wanderer");
  const [combatText, setCombatText] = useState("Explore the Vale · Find Elder Rowan");
  const [menuOpen, setMenuOpen] = useState(false);
  const [localLoaded, setLocalLoaded] = useState(false);
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSave, setCloudSave] = useState("Checking account…");
  const [inventory, setInventory] = useState({ potion: 3, fang: 0 });
  const [stalkerDefeated, setStalkerDefeated] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [npcMessage, setNpcMessage] = useState("");
  const supabaseRef = useRef<any>(null);
  const saveSnapshotRef = useRef<any>(null);
  const lastSavedRef = useRef("");
  const stalkerDefeatedRef = useRef(stalkerDefeated);
  stalkerDefeatedRef.current = stalkerDefeated;
  const xpRef = useRef(xp);
  xpRef.current = xp;
  const questRef = useRef(quest);
  questRef.current = quest;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  saveSnapshotRef.current = { position, health, level, xp, quest, playerName, inventory, stalkerDefeated };

  useEffect(() => {
    const saved = localStorage.getItem("shattered-vale-save");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (typeof data.x === "number" && typeof data.z === "number") setPosition({ x: data.x, z: data.z });
        if (typeof data.health === "number") setHealth(data.health);
        if (typeof data.level === "number") setLevel(data.level);
        if (typeof data.xp === "number") setXp(data.xp);
        if (["available", "active", "complete"].includes(data.quest)) setQuest(data.quest);
        if (typeof data.playerName === "string") setPlayerName(data.playerName.slice(0, 18));
        if (typeof data.stalkerDefeated === "boolean") setStalkerDefeated(data.stalkerDefeated);
        if (data.inventory && typeof data.inventory.potion === "number" && typeof data.inventory.fang === "number") setInventory({ potion: data.inventory.potion, fang: data.inventory.fang });
      } catch { /* Ignore invalid local save and start a fresh character. */ }
    }
    setLocalLoaded(true);
  }, []);

  useEffect(() => {
    if (!localLoaded) return;
    localStorage.setItem("shattered-vale-save", JSON.stringify({ x: position.x, z: position.z, health, level, xp, quest, playerName, inventory, stalkerDefeated }));
  }, [localLoaded, position, health, level, xp, quest, playerName, inventory, stalkerDefeated]);

  useEffect(() => {
    if (stalkerDefeated) runtimeRef.current?.restoreDefeated();
  }, [stalkerDefeated]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      setCloudSave("Local save only · database connection not configured");
      setCloudReady(true);
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) { setCloudSave("Local save only · database connection not configured"); setCloudReady(true); return; }
    supabaseRef.current = client;
    let active = true;
    const loadPlayer = async (session: any) => {
      if (!session?.user?.id) {
        setCloudUserId(null);
        setCloudSave("Sign in for cloud saves and multiplayer");
        setCloudReady(true);
        return;
      }
      setCloudReady(false);
      setCloudUserId(session.user.id);
      setCloudSave("Loading your character…");
      try {
        const { data: character, error } = await client.from("rpg_characters").select("*").eq("user_id", session.user.id).maybeSingle();
        if (error) throw error;
        if (!active) return;
        if (character) {
          setPlayerName(character.name);
          setLevel(character.level);
          setXp(character.xp);
          setHealth(character.health);
          setPosition({ x: character.position_x, z: character.position_z });
          setQuest(character.quest_state);
          setStalkerDefeated(character.stalker_defeated);
        }
        const { data: items, error: inventoryError } = await client.from("rpg_inventory").select("item_key,quantity").eq("user_id", session.user.id);
        if (inventoryError) throw inventoryError;
        if (!active) return;
        if (items?.length) {
          const savedInventory = { potion: 0, fang: 0 };
          for (const item of items) {
            if (item.item_key === "healing-potion") savedInventory.potion = item.quantity;
            if (item.item_key === "stalker-fang") savedInventory.fang = item.quantity;
          }
          setInventory(savedInventory);
        }
        setCloudSave("Cloud character connected · autosaving");
      } catch (error) {
        if (active) setCloudSave("Cloud save error · " + (error instanceof Error ? error.message : "unavailable"));
      } finally {
        if (active) setCloudReady(true);
      }
    };
    client.auth.getSession().then(({ data, error }) => {
      if (error) setCloudSave("Sign-in check failed");
      void loadPlayer(data.session);
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => { void loadPlayer(session); });
    return () => { active = false; subscription.unsubscribe(); void client.removeAllChannels(); supabaseRef.current = null; };
  }, []);

  useEffect(() => {
    if (!cloudReady || !cloudUserId) return;
    const save = async () => {
      const client = supabaseRef.current;
      if (!client) return;
      const snapshot = saveSnapshotRef.current;
      if (!snapshot) return;
      const serialized = JSON.stringify(snapshot);
      if (serialized === lastSavedRef.current) return;
      const userId = cloudUserId;
      const now = new Date().toISOString();
      const { error } = await client.from("rpg_characters").upsert({
        user_id: userId,
        name: snapshot.playerName,
        level: snapshot.level,
        xp: snapshot.xp,
        health: snapshot.health,
        position_x: snapshot.position.x,
        position_z: snapshot.position.z,
        quest_state: snapshot.quest,
        stalker_defeated: snapshot.stalkerDefeated,
        updated_at: now,
      }, { onConflict: "user_id" });
      if (error) { setCloudSave("Cloud save retrying…"); return; }
      const inventoryRows = [
        { user_id: userId, item_key: "healing-potion", quantity: snapshot.inventory.potion, updated_at: now },
        { user_id: userId, item_key: "stalker-fang", quantity: snapshot.inventory.fang, updated_at: now },
      ];
      const inventoryResult = await client.from("rpg_inventory").upsert(inventoryRows, { onConflict: "user_id,item_key" });
      const questResult = await client.from("rpg_quest_progress").upsert({
        user_id: userId,
        quest_key: "stalker-in-the-vale",
        status: snapshot.quest,
        progress: { stalkerDefeated: snapshot.stalkerDefeated },
        updated_at: now,
      }, { onConflict: "user_id,quest_key" });
      if (inventoryResult.error || questResult.error) setCloudSave("Character saved · some progression sync is pending");
      else { lastSavedRef.current = serialized; setCloudSave("Cloud save synced · " + new Date().toLocaleTimeString()); }
    };
    void save();
    const interval = window.setInterval(() => { void save(); }, 5000);
    return () => window.clearInterval(interval);
  }, [cloudReady, cloudUserId]);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    let cleanupKeys = () => {};
    const mount = mountRef.current;
    if (!mount) return;

    async function start() {
      try {
        const moduleUrl = new URL("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js");
        const THREE: any = await import(/* webpackIgnore: true */ moduleUrl.href);
        let initialX = 0, initialZ = 0, initialStalkerDefeated = false;
        try { const saved = JSON.parse(localStorage.getItem("shattered-vale-save") || "{}"); if (typeof saved.x === "number") initialX = saved.x; if (typeof saved.z === "number") initialZ = saved.z; initialStalkerDefeated = saved.stalkerDefeated === true; } catch { /* fresh character */ }
        if (cancelled || !mount) return;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x9bb8c7);
        scene.fog = new THREE.FogExp2(0x9bb8c7, 0.009);
        const camera = new THREE.PerspectiveCamera(62, mount.clientWidth / mount.clientHeight, 0.1, 450);
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
        renderer.setSize(mount.clientWidth, mount.clientHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        mount.appendChild(renderer.domElement);

        scene.add(new THREE.HemisphereLight(0xd9edff, 0x43513b, 2.0));
        const sun = new THREE.DirectionalLight(0xffe0b0, 2.8);
        sun.position.set(-35, 65, 22); sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.camera.left = -65; sun.shadow.camera.right = 65; sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
        scene.add(sun);

        const groundGeo = new THREE.PlaneGeometry(360, 360, 90, 90);
        groundGeo.rotateX(-Math.PI / 2);
        const p = groundGeo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i);
          const hill = Math.sin(x * 0.035) * 2.5 + Math.cos(z * 0.028) * 3.2 + Math.sin((x + z) * 0.018) * 2.2;
          p.setY(i, hill);
        }
        groundGeo.computeVertexNormals();
        const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x526d49, roughness: 1 }));
        ground.receiveShadow = true; scene.add(ground);

        const pathMat = new THREE.MeshStandardMaterial({ color: 0x9a8868, roughness: 1 });
        const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 170), pathMat);
        road.rotation.x = -Math.PI / 2; road.position.set(0, 0.12, -35); scene.add(road);

        const mountainMat = new THREE.MeshStandardMaterial({ color: 0x64757a, roughness: 1 });
        for (let i = 0; i < 11; i++) {
          const h = 24 + (i % 4) * 7;
          const peak = new THREE.Mesh(new THREE.ConeGeometry(13 + (i % 3) * 3, h, 6), mountainMat);
          peak.position.set(-95 + i * 19, h / 2 - 2, -120 - (i % 3) * 8);
          peak.rotation.y = i * 0.5; peak.castShadow = true; scene.add(peak);
        }

        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x493a2a });
        const leafMats = [0x294a37, 0x345b3c, 0x496947].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
        for (let i = 0; i < 165; i++) {
          const angle = i * 2.399, radius = 17 + Math.sqrt(i) * 5.1;
          let x = Math.cos(angle) * radius, z = Math.sin(angle) * radius - 27;
          if (Math.abs(x) < 7 && z > -115 && z < 18) continue;
          if (Math.hypot(x - 13, z + 19) < 8) continue;
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.4, 7), trunkMat);
          trunk.position.y = 1.7; trunk.castShadow = true; tree.add(trunk);
          const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2 + (i % 3) * 0.35, 5.4 + (i % 4) * 0.4, 7), leafMats[i % 3]);
          crown.position.y = 5.2; crown.castShadow = true; tree.add(crown);
          tree.position.set(x, 0, z); tree.rotation.y = angle; scene.add(tree);
        }

        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7a7b76, roughness: 0.9 });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x65452e, roughness: 0.9 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x493b35, roughness: 0.95 });
        function makeHouse(x: number, z: number, scale = 1) {
          const house = new THREE.Group();
          const base = new THREE.Mesh(new THREE.BoxGeometry(7 * scale, 4.5 * scale, 6 * scale), stoneMat);
          base.position.y = 2.25 * scale; base.castShadow = true; base.receiveShadow = true; house.add(base);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(5.3 * scale, 3.2 * scale, 4), roofMat);
          roof.position.y = 6.1 * scale; roof.rotation.y = Math.PI / 4; roof.castShadow = true; house.add(roof);
          const door = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 2.2 * scale, 0.15 * scale), woodMat);
          door.position.set(0, 1.1 * scale, 3.08 * scale); house.add(door);
          house.position.set(x, 0, z); scene.add(house);
        }
        makeHouse(-13, -20, 1.1); makeHouse(17, -33, 0.85); makeHouse(-19, -47, 0.8);

        const player = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x355a83, roughness: 0.68 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a77f, roughness: 0.85 });
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.05, 4, 8), bodyMat);
        body.position.y = 1.25; body.castShadow = true; player.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), skinMat);
        head.position.y = 2.25; head.castShadow = true; player.add(head);
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.12), new THREE.MeshStandardMaterial({ color: 0x9b4b32 }));
        cape.position.set(0, 1.35, 0.47); player.add(cape);
        player.position.set(initialX, 0, initialZ); scene.add(player);

        const elder = new THREE.Group();
        const elderBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.9, 4, 8), new THREE.MeshStandardMaterial({ color: 0x786d9a }));
        elderBody.position.y = 1.1; elder.add(elderBody);
        const elderHead = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), skinMat);
        elderHead.position.y = 2.05; elder.add(elderHead);
        elder.position.set(13, 0, -19); scene.add(elder);
        const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: 0xf3cf76, emissive: 0x8c5a16, emissiveIntensity: 0.6 }));
        marker.position.set(13, 3.4, -19); scene.add(marker);

        const enemy = new THREE.Group();
        const enemyMat = new THREE.MeshStandardMaterial({ color: 0x52634a });
        const wolf = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.8, 4, 8), enemyMat);
        wolf.rotation.z = Math.PI / 2; wolf.position.y = 0.65; enemy.add(wolf);
        const wolfHead = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 5), enemyMat);
        wolfHead.rotation.z = -Math.PI / 2; wolfHead.position.set(0.7, 0.78, 0); enemy.add(wolfHead);
        enemy.position.set(-18, 0, -68); enemy.visible = !(initialStalkerDefeated || stalkerDefeatedRef.current); scene.add(enemy);

        const remote = new Map<string, any>();
        let lastBroadcast = 0, lastDamage = 0, lastUi = 0, attackingUntil = 0, enemyDefeated = initialStalkerDefeated || stalkerDefeatedRef.current;
        let localX = initialX, localZ = initialZ, yaw = 0, velocityY = 0, jumpHeight = 0;
        let lastTime = performance.now();
        const keys: Record<string, boolean> = {};
        const keyDown = (e: KeyboardEvent) => { if (["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyE","KeyF","Escape"].includes(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === "Escape") setMenuOpen(v => !v); };
        const keyUp = (e: KeyboardEvent) => { keys[e.code] = false; };
        window.addEventListener("keydown", keyDown); window.addEventListener("keyup", keyUp);
        cleanupKeys = () => { window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); };

        const resize = () => { if (!mount) return; camera.aspect = mount.clientWidth / mount.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(mount.clientWidth, mount.clientHeight); };
        window.addEventListener("resize", resize);

        const animate = (now: number) => {
          if (cancelled) return;
          frame = requestAnimationFrame(animate);
          const dt = Math.min((now - lastTime) / 1000, 0.04); lastTime = now;
          const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
          const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
          const moving = forward !== 0 || side !== 0;
          if (moving) {
            const length = Math.hypot(forward, side);
            const f = forward / length, s = side / length;
            yaw = Math.atan2(s, f);
            localX += (Math.sin(yaw) * 8.4) * dt;
            localZ -= (Math.cos(yaw) * 8.4) * dt;
            player.rotation.y = yaw;
          }
          if (keys.Space && jumpHeight < 0.03) velocityY = 7.3;
          velocityY -= 19 * dt; jumpHeight = Math.max(0, jumpHeight + velocityY * dt);
          if (jumpHeight === 0) velocityY = 0;
          player.position.x = localX; player.position.z = localZ;
          const groundY = Math.sin(localX * 0.035) * 2.5 + Math.cos(localZ * 0.028) * 3.2 + Math.sin((localX + localZ) * 0.018) * 2.2;
          player.position.y = jumpHeight + groundY;
          const desired = new THREE.Vector3(localX - Math.sin(yaw) * 8, 5.5 + groundY, localZ + Math.cos(yaw) * 8.5);
          camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
          camera.lookAt(localX, 1.4 + groundY, localZ);

          const dx = localX - 13, dz = localZ + 19;
          marker.rotation.y += dt * 1.4; marker.position.y = 3.35 + Math.sin(now * 0.002) * 0.2;
          const ex = localX - enemy.position.x, ez = localZ - enemy.position.z;
          if (!enemyDefeated && Math.hypot(ex, ez) < 19 && Math.hypot(ex, ez) > 2.2) {
            enemy.position.x += (ex / Math.hypot(ex, ez)) * 1.8 * dt;
            enemy.position.z += (ez / Math.hypot(ex, ez)) * 1.8 * dt;
            enemy.rotation.y = Math.atan2(ex, ez);
          }
          if (!enemyDefeated && keys.KeyF && now > attackingUntil) {
            attackingUntil = now + 500;
            if (Math.hypot(ex, ez) < 4.5) {
              enemyDefeated = true;
              enemy.visible = false;
              setStalkerDefeated(true);
              setInventory(v => ({ ...v, fang: v.fang + 1 }));
              awardXp(35);
              setCombatText("The Vale Stalker is defeated · +35 XP");
            } else setCombatText("Your blade cuts through the air");
          }
          if (!enemyDefeated && Math.hypot(ex, ez) < 2.6 && now - lastDamage > 1600) { lastDamage = now; setHealth(v => Math.max(0, v - 8)); setCombatText("The Vale Stalker struck you · press F to fight"); }
          if (Math.hypot(dx, dz) < 4 && keys.KeyE) {
            if (questRef.current === "available") { questRef.current = "active"; setQuest("active"); setDialogue("Elder Rowan: A Vale Stalker prowls beyond the old road. Defeat it and return to me. Press F to attack when close."); void askElder("I am new to the Vale. What is happening here, and what should I do?"); }
            else if (questRef.current === "active" && enemyDefeated) { questRef.current = "complete"; setQuest("complete"); awardXp(50); setDialogue("Elder Rowan: You have protected the Vale. Take this blessing, wanderer. Your legend begins."); setCombatText("Quest complete · The Stalker in the Vale · +50 XP"); void askElder("I defeated the Stalker. What can you tell me about the Vale now?"); }
            else if (questRef.current === "active") { setDialogue("Elder Rowan: The Stalker still hunts near the broken road. Find it beyond the forest and defeat it."); void askElder("Give me a hint about where to find the Stalker and how to prepare."); }
            else { setDialogue("Elder Rowan: The Vale remembers your courage. New chapters will open as this world grows."); void askElder("Tell me a little more about the history and secrets of this village."); }
          }
          for (const [id, state] of remoteRef.current) {
            let avatar = remote.get(id);
            if (!avatar) {
              avatar = new THREE.Group();
              const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.0, 4, 8), new THREE.MeshStandardMaterial({ color: 0xb8794a }));
              m.position.y = 1.2; avatar.add(m); scene.add(avatar); remote.set(id, avatar);
            }
            avatar.position.set(state.x, 0, state.z); avatar.rotation.y = state.yaw;
          }
          for (const [id, avatar] of remote) if (!remoteRef.current.has(id)) { scene.remove(avatar); remote.delete(id); }
          if (now - lastBroadcast > 160) {
            lastBroadcast = now;
            channelRef.current?.send({ type: "broadcast", event: "player-state", payload: { id: PLAYER_ID, name: playerNameRef.current, x: localX, z: localZ, yaw, updatedAt: Date.now() } }).catch(() => {});
          }
          if (now - lastUi > 180) { lastUi = now; setPosition({ x: localX, z: localZ }); }
          renderer.render(scene, camera);
        };
        runtimeRef.current = { renderer, scene, camera, player, enemy, remote, resize, restoreDefeated: () => { enemyDefeated = true; enemy.visible = false; }, cleanup: () => { cancelAnimationFrame(frame); cleanupKeys(); window.removeEventListener("resize", resize); renderer.dispose(); } };
        setReady(true);
        frame = requestAnimationFrame(animate);
      } catch (err) {
        setError("The 3D world could not start. Try a current desktop browser with WebGL enabled.");
        console.error(err);
      }
    }
    void start();
    return () => { cancelled = true; cancelAnimationFrame(frame); cleanupKeys(); runtimeRef.current?.cleanup(); runtimeRef.current = null; };
  }, []);

  useEffect(() => {
    if (!cloudReady) return;
    const client = supabaseRef.current;
    if (!client || !cloudUserId) {
      setMultiplayer("Sign in to join secure multiplayer");
      setOnline(1);
      return;
    }
    const channel = client.channel("rpg:world:shattered-vale", {
      config: { private: true, broadcast: { self: false }, presence: { key: PLAYER_ID } },
    });
    channel.on("broadcast", { event: "player-state" }, ({ payload }: { payload: GamePlayerPresence }) => {
      if (!payload || payload.id === PLAYER_ID || typeof payload.id !== "string" ||
          typeof payload.name !== "string" || !Number.isFinite(payload.x) ||
          !Number.isFinite(payload.z) || !Number.isFinite(payload.yaw)) return;
      remoteRef.current.set(payload.id, payload as PlayerState);
    });
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const activeIds = new Set(Object.values(state).flatMap((entries: unknown) => (Array.isArray(entries) ? entries : []).map((entry: { id?: unknown }) => entry.id).filter((id: unknown): id is string => typeof id === "string")));
      for (const id of remoteRef.current.keys()) if (!activeIds.has(id)) remoteRef.current.delete(id);
      setOnline(Object.keys(state).length || 1);
    });
    channel.subscribe(async (status: string) => {
      if (status === "SUBSCRIBED") {
        setMultiplayer("Secure shared world · authenticated");
        await channel.track({ id: PLAYER_ID, userId: cloudUserId, name: playerNameRef.current, online_at: new Date().toISOString() });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setMultiplayer("Multiplayer connection unavailable · solo mode");
    });
    channelRef.current = channel;
    return () => { channelRef.current = null; void client.removeChannel(channel); remoteRef.current.clear(); };
  }, [cloudReady, cloudUserId]);

  async function askElder(message: string) {
    const client = supabaseRef.current;
    if (!client) return;
    const { data } = await client.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) return;
    setAiBusy(true);
    try {
      const response = await fetch("/api/game-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ npc: "Elder Rowan", playerName: playerNameRef.current, quest: questRef.current, message }),
      });
      const result = await response.json();
      if (response.ok && typeof result.answer === "string") setDialogue("Elder Rowan: " + result.answer);
    } catch {
      // The scripted quest dialogue remains available if AI is offline.
    } finally {
      setAiBusy(false);
    }
  }

  function holdKey(code: string, pressed: boolean) {
    window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code, bubbles: true }));
  }

  function awardXp(amount: number) {
    const total = xpRef.current + amount;
    const levelsGained = Math.floor(total / 100);
    xpRef.current = total % 100;
    setXp(total % 100);
    if (levelsGained > 0) setLevel(current => Math.min(1000, current + levelsGained));
  }

  function usePotion() {
    if (inventory.potion <= 0 || health >= 100) {
      setCombatText(inventory.potion <= 0 ? "No healing potions remain" : "Your vitality is already full");
      return;
    }
    setInventory(v => ({ ...v, potion: v.potion - 1 }));
    setHealth(v => Math.min(100, v + 40));
    setCombatText("Healing potion used · +40 vitality");
  }

  function interact() {
    keysRef.current.KeyE = true;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE", bubbles: true }));
    window.setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyE", bubbles: true })), 100);
  }
  function attack() {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF", bubbles: true }));
    window.setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyF", bubbles: true })), 100);
  }
  async function saveAndExit() {
    const snapshot = { x: position.x, z: position.z, health, level, xp, quest, playerName, inventory, stalkerDefeated };
    localStorage.setItem("shattered-vale-save", JSON.stringify(snapshot));
    if (cloudUserId && supabaseRef.current) {
      setCloudSave("Saving your character…");
      try {
        const now = new Date().toISOString();
        const client = supabaseRef.current;
        const character = await client.from("rpg_characters").upsert({ user_id: cloudUserId, name: playerName, level, xp, health, position_x: position.x, position_z: position.z, quest_state: quest, stalker_defeated: stalkerDefeated, updated_at: now }, { onConflict: "user_id" });
        if (character.error) throw character.error;
        const inventoryResult = await client.from("rpg_inventory").upsert([
          { user_id: cloudUserId, item_key: "healing-potion", quantity: inventory.potion, updated_at: now },
          { user_id: cloudUserId, item_key: "stalker-fang", quantity: inventory.fang, updated_at: now },
        ], { onConflict: "user_id,item_key" });
        if (inventoryResult.error) throw inventoryResult.error;
        const questResult = await client.from("rpg_quest_progress").upsert({ user_id: cloudUserId, quest_key: "stalker-in-the-vale", status: quest, progress: { stalkerDefeated }, updated_at: now }, { onConflict: "user_id,quest_key" });
        if (questResult.error) throw questResult.error;
      } catch {
        setCloudSave("Local save retained · cloud save will retry next time");
      }
    }
    window.location.href = "/";
  }

  return <main className="rpg-shell">
    <div className="rpg-topbar"><a href="/" className="rpg-brand"><span>O</span> ORCHESTRATOR <i>/</i> GAME STUDIO</a><div className="rpg-top-actions"><span className="world-status"><b/> THE SHATTERED VALE</span>{!cloudUserId && <a href="/" className="rpg-menu-btn">SIGN IN / CLOUD SAVE</a>}<button onClick={() => setMenuOpen(v => !v)} className="rpg-menu-btn">☰</button></div></div>
    <section className="rpg-stage">
      <div className="world-canvas" ref={mountRef} />
      {!ready && !error && <div className="world-loading"><div className="loading-rune">✧</div><strong>Entering the Shattered Vale</strong><span>Preparing the world…</span></div>}
      {error && <div className="world-loading"><strong>World unavailable</strong><span>{error}</span></div>}
      <div className="world-vignette"/>
      <div className="rpg-hud">
        <div className="character-card"><div className="character-emblem">✦</div><div className="character-info"><strong>{playerName}</strong><span>Level {level} · Vale Wanderer</span><div className="xp-track"><i style={{width: xp + "%"}}/></div></div><button className="name-edit" onClick={() => { const n = window.prompt("Choose your adventurer name", playerName); if (n?.trim()) setPlayerName(n.trim().slice(0,18)); }}>✎</button></div>
        <div className="vitals-card"><div><span>VITALITY</span><b>{health}/100</b></div><div className="health-track"><i style={{width: health + "%"}}/></div><div className="vitals-note">WORLD LEVEL · 01</div></div>
        <div className="quest-card"><span className="quest-kicker">CURRENT OBJECTIVE</span><strong>{quest === "available" ? "A Stranger's Welcome" : quest === "active" ? "The Stalker in the Vale" : "The Vale Remembers"}</strong><p>{quest === "available" ? "Find Elder Rowan near the lantern in the village." : quest === "active" ? "Defeat the Vale Stalker beyond the old road, then return to Rowan." : "Your first chapter is complete. More adventures await."}</p></div>
      </div>
      <div className="world-toast">{combatText}</div>
      <div className="world-footer"><div className="multiplayer-pill"><span className="online-dot"/> {online} {online === 1 ? "adventurer" : "adventurers"} · {multiplayer} · {cloudSave}</div><div className="coords">X {position.x.toFixed(0)} · Z {position.z.toFixed(0)}</div></div>
      {menuOpen && <div className="rpg-menu"><div className="inventory-summary">INVENTORY · {inventory.potion} HEALING POTIONS · {inventory.fang} STALKER FANGS</div><button onClick={saveAndExit}>Save & return to Orchestrator</button><button onClick={usePotion}>Use healing potion · {inventory.potion}</button><button onClick={() => { setHealth(100); setCombatText("Restored at the village lantern"); }}>Rest · Restore vitality</button><button onClick={() => setMenuOpen(false)}>Close menu</button></div>}
      <div className="interaction-hint"><span>E</span> Speak / interact <span>F</span> Attack <span>SPACE</span> Jump</div>
      <div className="touch-controls"><div className="move-pad"><span/><button onPointerDown={() => holdKey("KeyW", true)} onPointerUp={() => holdKey("KeyW", false)} onPointerLeave={() => holdKey("KeyW", false)} onPointerCancel={() => holdKey("KeyW", false)}>▲</button><span/><button onPointerDown={() => holdKey("KeyA", true)} onPointerUp={() => holdKey("KeyA", false)} onPointerLeave={() => holdKey("KeyA", false)} onPointerCancel={() => holdKey("KeyA", false)}>◀</button><button onPointerDown={() => holdKey("KeyS", true)} onPointerUp={() => holdKey("KeyS", false)} onPointerLeave={() => holdKey("KeyS", false)} onPointerCancel={() => holdKey("KeyS", false)}>▼</button><button onPointerDown={() => holdKey("KeyD", true)} onPointerUp={() => holdKey("KeyD", false)} onPointerLeave={() => holdKey("KeyD", false)} onPointerCancel={() => holdKey("KeyD", false)}>▶</button></div><div className="action-pad"><button onClick={interact}>INTERACT</button><button onClick={attack}>ATTACK</button><button onClick={() => holdKey("Space", true)} onPointerUp={() => holdKey("Space", false)} onPointerLeave={() => holdKey("Space", false)} onPointerCancel={() => holdKey("Space", false)}>JUMP</button></div></div>
    </section>
    <section className="rpg-bottom">
      <div className="story-panel"><span className="story-mark">✧</span><div className="story-copy"><b>THE SHATTERED VALE {aiBusy ? "· ELDER ROWAN IS SPEAKING" : ""}</b><p>{dialogue}</p><form className="npc-chat" onSubmit={event => { event.preventDefault(); const message = npcMessage.trim(); if (message && !aiBusy) { setNpcMessage(""); void askElder(message); } }}><input value={npcMessage} onChange={event => setNpcMessage(event.target.value)} maxLength={400} placeholder={cloudUserId ? "Ask Elder Rowan anything…" : "Sign in to chat with AI characters"} disabled={!cloudUserId || aiBusy} /><button type="submit" disabled={!cloudUserId || aiBusy || !npcMessage.trim()}>{aiBusy ? "Thinking…" : "Ask Rowan"}</button></form></div></div>
      <div className="controls-panel"><b>CONTROLS</b><p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move <kbd>SPACE</kbd> Jump</p><p><kbd>E</kbd> Interact <kbd>F</kbd> Attack <kbd>ESC</kbd> Menu</p></div>
    </section>
    <div className="rpg-disclaimer">EARLY ACCESS PROTOTYPE · Signed-in cloud character, inventory and quest saves · Local backup fallback · Realtime visual multiplayer (not server-authoritative)</div>
  </main>;
}
