import {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {v4} from 'uuid';
import {SOCKET_ACTIONS, socket} from '../../socket';

export const Main = () => {
    const [currentUsername, setCurrentUsername] = useState('');
    const [username, setUsername] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        setCurrentUsername(localStorage.getItem('username'));

        socket.on(SOCKET_ACTIONS.VALIDATE_USERNAME, ({username, type}) => {
            setCurrentUsername(username);
            if (type === 'operator') {
                navigate('/operator');
            }
        });
    }, []);

    useEffect(() => {
        if (currentUsername) {
            // validate on back
            socket.emit(SOCKET_ACTIONS.VALIDATE_USERNAME, currentUsername);
        }
    }, [currentUsername]);

    const onSubmit = () => {
        setUsername('');
        localStorage.setItem('username', username);
        setCurrentUsername(username);
    };

    return (
        <div className="sg-main-view">
            {currentUsername ? (
                <Link to={`/room/${v4()}`} className="sg-button sg-button__call">
                    Позвонить
                </Link>
            ) : (
                <div className="sg-main-view__form">
                    <input
                        type="text"
                        placeholder="Введите имя"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                    />
                    <button onClick={onSubmit}>Войти</button>
                </div>
            )}
        </div>
    );
};
