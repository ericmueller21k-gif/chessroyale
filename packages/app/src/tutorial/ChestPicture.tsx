import { WelcomeChestArt } from "../welcome-chest/ChestArt.tsx";

/** The Welcome Chest's picture in the tutorials' list: the one place it's drawn from. */
export const ChestPicture = () => (
  <span style={{ width: "100%", aspectRatio: "1" }}>
    <WelcomeChestArt />
  </span>
);
