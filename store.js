import { useMemo } from 'react'
import { createStore, applyMiddleware } from 'redux'
import { composeWithDevTools } from 'redux-devtools-extension'
import { persistReducer, REHYDRATE } from 'redux-persist'
import storage from 'redux-persist/lib/storage'

let store

const exampleInitialState = {
  sessionId: null,
  name: '',
  hydrated: false
}

export const actionTypes = {
  SET_SESSION_ID: 'SET_SESSION_ID',
  SET_NAME: 'SET_NAME',
}

// REDUCERS
export const reducer = (state = exampleInitialState, action) => {
  switch (action.type) {
    case REHYDRATE:
      return {
        ...state,
        hydrated: true,
      }
    case actionTypes.SET_SESSION_ID:
      return {
        ...state,
        sessionId: action.sessionId,
      }
    case actionTypes.SET_NAME:
      return {
        ...state,
        name: action.name,
      }
    default:
      return state
  }
}

// ACTIONS
export const setSessionId = (sessionId) => {
  return { type: actionTypes.SET_SESSION_ID, sessionId }
}

export const setName = (name) => {
  return { type: actionTypes.SET_NAME, name }
}

const persistConfig = {
  key: 'primary',
  storage,
  whitelist: ['sessionId'], // place to select which state you want to persist
}

const persistedReducer = persistReducer(persistConfig, reducer)

function makeStore(initialState = exampleInitialState) {
  return createStore(
    persistedReducer,
    initialState,
    composeWithDevTools(applyMiddleware())
  )
}

export const initializeStore = (preloadedState) => {
  let _store = store ?? makeStore(preloadedState)

  // After navigating to a page with an initial Redux state, merge that state
  // with the current state in the store, and create a new store
  if (preloadedState && store) {
    _store = makeStore({
      ...store.getState(),
      ...preloadedState,
    })
    // Reset the current store
    store = undefined
  }

  // For SSG and SSR always create a new store
  if (typeof window === 'undefined') return _store
  // Create the store once in the client
  if (!store) store = _store

  return _store
}

export function useStore(initialState) {
  const store = useMemo(() => initializeStore(initialState), [initialState])
  return store
}
