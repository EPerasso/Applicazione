import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GLView } from 'expo-gl';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import type { AvatarConfig } from '@/src/components/Avatar';

const BG: Record<string, number> = {
  violet: 0x7C3AED, pink: 0xEC4899, cyan: 0x22D3EE, amber: 0xF59E0B,
  emerald: 0x10B981, ruby: 0xF43F5E, midnight: 0x312E81, gold: 0xFBBF24,
};

const SKIN: Record<string, number> = {
  fair: 0xFDE5C8, medium: 0xE8B594, tan: 0xC68863, brown: 0x8D5A3C,
  dark: 0x5D3A22, ghost: 0xE0DEF7, ember: 0xFF7847, frost: 0xA5F3FC,
};

const HAT_COLOR: Record<string, number> = {
  beanie: 0xEF4444, cap: 0x2563EB, headband: 0x10B981,
  wizard: 0x4C1D95, horns: 0xFBBF24, crown: 0xFBBF24,
};

type Props = { config: AvatarConfig; size?: number };

export function AvatarThree({ config, size = 180 }: Props) {
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animRef.current != null) cancelAnimationFrame(animRef.current);
    };
  }, []);

  return (
    <View style={{ width: size, height: size }} testID="avatar-3d">
      <GLView
        style={{ flex: 1 }}
        onContextCreate={async (gl) => {
          const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
          const scene = new THREE.Scene();

          const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
          camera.position.set(0, 1.0, 4.2);
          camera.lookAt(0, 0.4, 0);

          const renderer = new Renderer({ gl, alpha: true });
          renderer.setSize(w, h);
          renderer.setClearColor(0x000000, 0);

          // Lights
          const ambient = new THREE.AmbientLight(0xffffff, 0.6);
          scene.add(ambient);
          const key = new THREE.DirectionalLight(0xffffff, 0.9);
          key.position.set(2, 3, 4);
          scene.add(key);
          const rim = new THREE.PointLight(0xff66ff, 0.4);
          rim.position.set(-3, 1, -2);
          scene.add(rim);

          // Group for the whole character
          const root = new THREE.Group();
          scene.add(root);

          const skinHex = SKIN[config.skin || 'medium'] || SKIN.medium;
          const bgHex = BG[config.bg || 'violet'] || BG.violet;

          const skinMat = new THREE.MeshStandardMaterial({
            color: skinHex, roughness: 0.6, metalness: 0.05,
          });
          const clothMat = new THREE.MeshStandardMaterial({
            color: bgHex, roughness: 0.5, metalness: 0.1,
          });
          const pantsMat = new THREE.MeshStandardMaterial({
            color: 0x1F2937, roughness: 0.6,
          });
          const shoeMat = new THREE.MeshStandardMaterial({
            color: 0x0B1220, roughness: 0.4,
          });
          const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1F1B30 });
          const whiteMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });

          // Background plane disc (soft glow)
          const disc = new THREE.Mesh(
            new THREE.CircleGeometry(1.7, 64),
            new THREE.MeshBasicMaterial({ color: bgHex, transparent: true, opacity: 0.2 }),
          );
          disc.position.set(0, 0.6, -1.5);
          scene.add(disc);

          // Head
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 32), skinMat);
          head.position.set(0, 1.45, 0);
          root.add(head);

          // Eyes (whites + pupils)
          const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), whiteMat);
          eyeL.position.set(-0.15, 1.50, 0.40);
          const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), whiteMat);
          eyeR.position.set(0.15, 1.50, 0.40);
          root.add(eyeL, eyeR);
          const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
          pupilL.position.set(-0.15, 1.50, 0.46);
          const pupilR = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
          pupilR.position.set(0.15, 1.50, 0.46);
          root.add(pupilL, pupilR);

          // Mouth
          const mouth = new THREE.Mesh(
            new THREE.TorusGeometry(0.10, 0.022, 8, 16, Math.PI),
            eyeMat,
          );
          mouth.position.set(0, 1.30, 0.42);
          mouth.rotation.z = Math.PI;
          root.add(mouth);

          // Neck
          const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.15, 0.18, 16),
            skinMat,
          );
          neck.position.set(0, 1.05, 0);
          root.add(neck);

          // Torso
          const torso = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.36, 0.85, 24),
            clothMat,
          );
          torso.position.set(0, 0.50, 0);
          root.add(torso);

          // Arms
          const armGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.75, 16);
          const armL = new THREE.Mesh(armGeo, clothMat);
          armL.position.set(-0.50, 0.55, 0);
          armL.rotation.z = Math.PI / 12;
          const armR = new THREE.Mesh(armGeo, clothMat);
          armR.position.set(0.50, 0.55, 0);
          armR.rotation.z = -Math.PI / 12;
          root.add(armL, armR);
          // Hands
          const handL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), skinMat);
          handL.position.set(-0.62, 0.17, 0);
          const handR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), skinMat);
          handR.position.set(0.62, 0.17, 0);
          root.add(handL, handR);

          // Legs
          const legGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.85, 16);
          const legL = new THREE.Mesh(legGeo, pantsMat);
          legL.position.set(-0.18, -0.35, 0);
          const legR = new THREE.Mesh(legGeo, pantsMat);
          legR.position.set(0.18, -0.35, 0);
          root.add(legL, legR);
          // Shoes
          const shoeGeo = new THREE.BoxGeometry(0.30, 0.10, 0.40);
          const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
          shoeL.position.set(-0.18, -0.83, 0.05);
          const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
          shoeR.position.set(0.18, -0.83, 0.05);
          root.add(shoeL, shoeR);

          // Hat
          const hat = config.hat || 'none';
          if (hat !== 'none') {
            const hatColor = HAT_COLOR[hat] || 0x4C1D95;
            const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.5 });
            if (hat === 'wizard') {
              const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.65, 24), hatMat);
              cone.position.set(0, 2.05, 0);
              root.add(cone);
            } else if (hat === 'crown') {
              const ring = new THREE.Mesh(
                new THREE.CylinderGeometry(0.48, 0.48, 0.16, 8, 1, true), hatMat,
              );
              ring.position.set(0, 1.85, 0);
              root.add(ring);
            } else if (hat === 'horns') {
              const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 12), hatMat);
              horn1.position.set(-0.20, 1.85, 0);
              horn1.rotation.z = -Math.PI / 10;
              const horn2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 12), hatMat);
              horn2.position.set(0.20, 1.85, 0);
              horn2.rotation.z = Math.PI / 10;
              root.add(horn1, horn2);
            } else if (hat === 'headband') {
              const band = new THREE.Mesh(
                new THREE.TorusGeometry(0.42, 0.04, 8, 32), hatMat,
              );
              band.position.set(0, 1.68, 0);
              band.rotation.x = Math.PI / 2;
              root.add(band);
            } else {
              // beanie / cap
              const dome = new THREE.Mesh(new THREE.SphereGeometry(0.43, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
              dome.position.set(0, 1.65, 0);
              root.add(dome);
              if (hat === 'cap') {
                const brim = new THREE.Mesh(
                  new THREE.BoxGeometry(0.85, 0.05, 0.32), hatMat,
                );
                brim.position.set(0, 1.62, 0.25);
                root.add(brim);
              }
            }
          }

          let frame = 0;
          const animate = () => {
            frame += 1;
            root.rotation.y = Math.sin(frame * 0.012) * 0.5;
            root.position.y = Math.sin(frame * 0.04) * 0.05;
            renderer.render(scene, camera);
            gl.endFrameEXP();
            animRef.current = requestAnimationFrame(animate);
          };
          animate();
        }}
      />
    </View>
  );
}
