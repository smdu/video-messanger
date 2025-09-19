import {Route, Routes, HashRouter} from 'react-router';
import {Main} from '../view/Main';
import {Room} from '../view/Room/Room';
import {Layout} from '../view/Layout/Layout';
import {Operator} from '../view/Operator';

export const App = () => {
    return (
        <HashRouter>
            <Routes>
                <Route element={<Layout />}>
                    <Route path="/" element={<Main />}>
                        <Route path="/:username" element={<Main />} />
                    </Route>
                    <Route path="room/:id" element={<Room />} />
                    <Route path="operator" element={<Operator />} />
                </Route>
            </Routes>
        </HashRouter>
    );
};
