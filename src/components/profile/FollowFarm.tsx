"use client";

import { useEffect } from "react";
import { onFarmSwitched } from "./switchFarm";

/** On every signed-in page, so a tab left open keeps up when another one switches or adds a farm. */
export default function FollowFarm() {
  useEffect(onFarmSwitched, []);
  return null;
}
