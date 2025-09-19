import {useState, useCallback, useRef, useEffect} from 'react';

export default function useStateWithCallback<T extends unknown>(initialState: T) {
    const [state, setState] = useState<T>(initialState);
    const cbRef = useRef(null);

    const updateState = useCallback((newState: T, cb: (prev: T) => T) => {
        cbRef.current = cb;

        setState((prev: T) => (typeof newState === 'function' ? newState(prev) : newState));
    }, []);

    useEffect(() => {
        if (cbRef.current) {
            cbRef.current(state);
            cbRef.current = null;
        }
    }, [state]);

    return [state, updateState];
}
