import { createSlice } from "@reduxjs/toolkit";

const sessionSlice = createSlice({
  name: "session",
  initialState: { signedIn: false, restoring: true },
  reducers: {
    signedIn(state) {
      state.signedIn = true;
      state.restoring = false;
    },
    signedOut(state) {
      state.signedIn = false;
      state.restoring = false;
    },
  },
});

export const { signedIn, signedOut } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;
