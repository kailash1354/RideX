// logged-in user data for the whole app
import { IUser } from '@/models/user.model'
import { createSlice } from '@reduxjs/toolkit'

// user data shape
interface IuserState {
  userData: IUser | null
}

// start with no user
const initialState: IuserState = {
  userData:null

}

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
   // save the new user data
   setUserData:(state,action)=>{
   state.userData=action.payload
   }
  },
})

// dispatch this to update user everywhere
export const { setUserData  } = userSlice.actions
export default userSlice.reducer