// redux store, only user slice for now
import { configureStore } from '@reduxjs/toolkit'
import userReducer from "./userSlice"
export const store = configureStore({
  // state shape: store.user holds user slice
  reducer: {
   user:userReducer
  },
})

// types taken from the store
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch