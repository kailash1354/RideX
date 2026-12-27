'use client'
// connect the app to redux store
import React, { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { store } from './store'

function ReduxProvider({children}:{children:ReactNode}) {
  return (
    // any page below can read or update user data
    <Provider store={store}>
        {children}
    </Provider>
  )
}

export default ReduxProvider
