import { Component, useMemo, type ReactNode } from "react";
import { View } from "react-native";
import type { MemberProfileDto } from "@familyhealth/shared";
import { Canvas } from "./Canvas";
import { avatarSpec, ageFromDob, type AvatarSpec } from "./avatarSpec";
import { Avatar } from "../ui";

function Hair({ spec }: { spec: AvatarSpec }) {
  const m = <meshStandardMaterial color={spec.hair} roughness={0.9} />;
  switch (spec.hairStyle) {
    case "bald":
      return null;
    case "tuft":
      return (
        <mesh position={[0, 0.62, 0.1]}>
          <sphereGeometry args={[0.12, 16, 16]} />
          {m}
        </mesh>
      );
    case "long":
      return (
        <group>
          <mesh position={[0, 0.12, -0.08]} scale={[1.08, 1.12, 1.02]}>
            <sphereGeometry args={[0.52, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            {m}
          </mesh>
          <mesh position={[0, -0.25, -0.22]} scale={[1, 1.1, 0.6]}>
            <sphereGeometry args={[0.45, 24, 24]} />
            {m}
          </mesh>
        </group>
      );
    case "bun":
      return (
        <group>
          <mesh position={[0, 0.1, -0.05]} scale={[1.04, 1.04, 1.02]}>
            <sphereGeometry args={[0.52, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            {m}
          </mesh>
          <mesh position={[0, 0.62, -0.1]}>
            <sphereGeometry args={[0.18, 20, 20]} />
            {m}
          </mesh>
        </group>
      );
    default:
      return (
        <mesh position={[0, 0.1, -0.03]} scale={[1.04, 1.04, 1.02]}>
          <sphereGeometry args={[0.52, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          {m}
        </mesh>
      );
  }
}

function Figure({ spec }: { spec: AvatarSpec }) {
  const eye = (x: number) => (
    <mesh key={x} position={[x, 0.05, 0.47]}>
      <sphereGeometry args={[0.045, 12, 12]} />
      <meshStandardMaterial color="#1F2937" />
    </mesh>
  );
  return (
    <group rotation={[0.04, -0.35, 0]} position={[0, -0.15, 0]}>
      {/* body */}
      <mesh position={[0, -0.95 * spec.bodyScale, 0]} scale={[1, spec.bodyScale, 0.8]}>
        <capsuleGeometry args={[0.52, 0.55, 8, 24]} />
        <meshStandardMaterial color={spec.shirt} roughness={0.7} />
      </mesh>
      {/* neck */}
      <mesh position={[0, -0.5 * spec.headScale, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.2, 16]} />
        <meshStandardMaterial color={spec.skin} roughness={0.8} />
      </mesh>
      {/* head */}
      <group scale={spec.headScale}>
        <mesh>
          <sphereGeometry args={[0.5, 40, 40]} />
          <meshStandardMaterial color={spec.skin} roughness={0.8} />
        </mesh>
        {eye(-0.17)}
        {eye(0.17)}
        <mesh position={[0, -0.14, 0.47]} scale={[1.6, 0.6, 0.5]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshStandardMaterial color="#B4533C" />
        </mesh>
        {spec.glasses && (
          <group position={[0, 0.05, 0.5]}>
            {[-0.17, 0.17].map((x) => (
              <mesh key={x} position={[x, 0, 0]}>
                <torusGeometry args={[0.1, 0.012, 8, 24]} />
                <meshStandardMaterial color="#27272A" metalness={0.5} roughness={0.4} />
              </mesh>
            ))}
            <mesh>
              <boxGeometry args={[0.1, 0.012, 0.012]} />
              <meshStandardMaterial color="#27272A" />
            </mesh>
          </group>
        )}
        <Hair spec={spec} />
      </group>
    </group>
  );
}

// If WebGL/expo-gl is unavailable (old device, SSR, context limit) fall back to the flat avatar.
class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Avatar3D({
  member,
  size = 56,
}: {
  member: Pick<MemberProfileDto, "name" | "sex" | "dob"> & { id?: string };
  size?: number;
}) {
  const spec = useMemo(
    () => avatarSpec({ name: member.name, sex: member.sex, age: ageFromDob(member.dob) }),
    [member.name, member.sex, member.dob]
  );
  return (
    <GLBoundary fallback={<Avatar name={member.name} size={size} seed={member.id} />}>
      <View
        style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: spec.shirt + "26" }}
        pointerEvents="none"
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Avatar of ${member.name}`}
      >
        {/* frameloop="demand": one render, no perpetual animation (calm UI, saves battery) */}
        <Canvas frameloop="demand" camera={{ position: [0, 0.1, 2.6], fov: 38 }} style={{ width: size, height: size }}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[2, 3, 3]} intensity={1.6} />
          <Figure spec={spec} />
        </Canvas>
      </View>
    </GLBoundary>
  );
}
